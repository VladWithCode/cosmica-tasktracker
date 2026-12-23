package drive

import (
	"context"
	"errors"
	"log"
	"time"

	"github.com/vladwithcode/tasktracker/internal/db"
	"github.com/vladwithcode/tasktracker/internal/notifications"
)

const (
	checkInterval = 15 * time.Minute
	retryAfter    = 6 * time.Hour
	emptyRecheck  = 24 * time.Hour
	backupTimeout = 2 * time.Minute
	alertTTL      = 24 * 60 * 60

	// A single failure is often Google having a bad moment, so the user is told
	// only when it keeps failing.
	unavailableAlertAttempt = 3
)

// What keeps automatic backups from working.
const (
	ProblemAccessLost  = "access_lost"
	ProblemDriveFull   = "drive_full"
	ProblemUnavailable = "unavailable"
)

// StartScheduler makes the weekly backups until the context ends.
func StartScheduler(ctx context.Context) {
	if !IsConfigured() {
		log.Println("drive backups disabled: Google credentials are missing")
		return
	}
	log.Println("drive backup scheduler started")

	ticker := time.NewTicker(checkInterval)
	defer ticker.Stop()
	for {
		RunDueBackups(ctx, sendAlert)
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

// RunDueBackups makes every automatic backup that is due. It calls alert once
// per problem, not on every retry.
func RunDueBackups(ctx context.Context, alert func(ctx context.Context, userID string, problem string)) {
	for ctx.Err() == nil {
		userID, err := db.ClaimDueDriveBackup(ctx, retryAfter)
		if errors.Is(err, db.ErrDriveConnectionNotFound) {
			return
		}
		if err != nil {
			log.Printf("drive scheduler: claim backup: %v", err)
			return
		}

		if err := makeDueBackup(ctx, userID); err != nil {
			log.Printf("drive scheduler: backup of user %s: %v", userID, err)
			if problem := recordProblem(ctx, userID, err); problem != "" {
				alert(ctx, userID, problem)
			}
		}
	}
}

func makeDueBackup(ctx context.Context, userID string) error {
	ctx, cancel := context.WithTimeout(ctx, backupTimeout)
	defer cancel()

	data, err := db.ExportBackupData(ctx, userID)
	if err != nil {
		return err
	}
	// Empty backups would push the useful ones out of the kept ones.
	if data.IsEmpty() {
		return db.PostponeDriveBackup(ctx, userID, time.Now().Add(emptyRecheck))
	}
	_, err = saveBackup(ctx, userID, data)
	return err
}

// recordProblem returns the problem to tell the user about, or "" for none.
func recordProblem(ctx context.Context, userID string, cause error) string {
	problem, fromAttempt := ProblemUnavailable, unavailableAlertAttempt
	switch {
	case errors.Is(cause, ErrNotConnected):
		return ""
	case errors.Is(cause, ErrNeedsReconnect):
		// The connection is already marked, which also stops the retries.
		return ProblemAccessLost
	case errors.Is(cause, ErrDriveFull):
		problem, fromAttempt = ProblemDriveFull, 1
	}

	isNew, err := db.RecordDriveFailure(ctx, userID, problem, fromAttempt)
	if err != nil {
		log.Printf("drive scheduler: record failure: %v", err)
	}
	if !isNew {
		return ""
	}
	return problem
}

var alertBodies = map[string]string{
	ProblemAccessLost:  "Se perdió el acceso a tu Google Drive. Vuelve a conectarlo para seguir guardando respaldos.",
	ProblemDriveFull:   "Tu Google Drive no tiene espacio. Libera un poco para seguir guardando respaldos.",
	ProblemUnavailable: "Google Drive no responde desde hace varias horas. Se sigue intentando.",
}

func sendAlert(ctx context.Context, userID string, problem string) {
	config := notifications.LoadConfigFromEnv()
	if !config.CanSend() {
		return
	}
	_, err := notifications.SendNotificationToUserWithConfig(ctx, userID, &notifications.NotificationPayload{
		Title:   "No se pudo guardar tu respaldo",
		Body:    alertBodies[problem],
		Icon:    "/icon-192x192.png",
		Badge:   "/badge-72x72.png",
		Tag:     "drive-backup",
		URL:     "/profile",
		TTL:     alertTTL,
		Actions: []notifications.NotificationAction{{Action: "view", Title: "Ver respaldo"}},
	}, config)
	if err != nil {
		log.Printf("drive scheduler: alert user %s: %v", userID, err)
	}
}
