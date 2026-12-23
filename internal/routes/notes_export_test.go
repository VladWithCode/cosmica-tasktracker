package routes

import (
	"archive/zip"
	"bytes"
	"fmt"
	"net/http"
	"path"
	"slices"
	"strings"
	"testing"
	"time"
)

// exportedDays returns the folder of each exported note.
func exportedDays(t *testing.T, content []byte) []string {
	t.Helper()
	archive, err := zip.NewReader(bytes.NewReader(content), int64(len(content)))
	if err != nil {
		t.Fatal(err)
	}
	var days []string
	for _, file := range archive.File {
		days = append(days, path.Dir(file.Name))
	}
	return days
}

func TestNotesExport(t *testing.T) {
	router := setupAuthRouteTest(t)
	suffix := time.Now().UnixNano() % 1_000_000_000
	owner, other := fmt.Sprintf("notes_export_%d", suffix), fmt.Sprintf("notes_export_other_%d", suffix)
	t.Cleanup(func() {
		cleanupNotesUser(t, owner)
		cleanupNotesUser(t, other)
	})
	ownerCookie := registerNotesUser(t, router, owner)
	otherCookie := registerNotesUser(t, router, other)

	const url = "/api/v1/notes/export"
	if response := requestBackup(router, http.MethodGet, url, nil, ownerCookie); response.Code != http.StatusNotFound ||
		!strings.Contains(response.Body.String(), "No tienes notas para exportar") {
		t.Fatalf("empty export status = %d body = %s", response.Code, response.Body)
	}
	if response := requestBackup(router, http.MethodGet, url, nil, nil); response.Code != http.StatusUnauthorized {
		t.Fatalf("signed out status = %d", response.Code)
	}

	for _, daysAgo := range []int{200, 5, 4, 3, 2, 0} {
		insertBackdatedNotes(t, owner, daysAgo, 1)
	}
	insertBackdatedNotes(t, other, 1, 1)
	day := func(daysAgo int) string { return dbDayOffset(t, -daysAgo) }

	tests := map[string]struct {
		query    string
		filename string
		want     []string
	}{
		"all": {
			"", "cosmica-notas-" + day(0) + ".zip",
			[]string{day(200), day(5), day(4), day(3), day(2), day(0)},
		},
		"today": {
			"?from=" + day(0) + "&to=" + day(0), "cosmica-notas-del-" + day(0) + ".zip",
			[]string{day(0)},
		},
		"range includes both ends": {
			"?from=" + day(4) + "&to=" + day(2), "cosmica-notas-" + day(4) + "-a-" + day(2) + ".zip",
			[]string{day(4), day(3), day(2)},
		},
		"more than 90 days": {
			"?from=" + day(200) + "&to=" + day(5), "cosmica-notas-" + day(200) + "-a-" + day(5) + ".zip",
			[]string{day(200), day(5)},
		},
	}
	for name, test := range tests {
		t.Run(name, func(t *testing.T) {
			response := requestBackup(router, http.MethodGet, url+test.query, nil, ownerCookie)
			if response.Code != http.StatusOK {
				t.Fatalf("status = %d body = %s", response.Code, response.Body)
			}
			if got, want := response.Header().Get("Content-Disposition"), `attachment; filename="`+test.filename+`"`; got != want {
				t.Fatalf("content disposition = %q, want %q", got, want)
			}
			if got := exportedDays(t, response.Body.Bytes()); !slices.Equal(got, test.want) {
				t.Fatalf("days = %v, want %v", got, test.want)
			}
		})
	}

	if response := requestBackup(router, http.MethodGet, url, nil, otherCookie); !slices.Equal(exportedDays(t, response.Body.Bytes()), []string{day(1)}) {
		t.Fatal("the export must only hold the user's own notes")
	}
	if response := requestBackup(router, http.MethodGet, url+"?from="+day(1)+"&to="+day(1), nil, ownerCookie); response.Code != http.StatusNotFound {
		t.Fatalf("day without notes status = %d body = %s", response.Code, response.Body)
	}
	for _, query := range []string{"?from=2026-12-01", "?to=2026-12-01", "?from=x&to=2026-12-01", "?from=2026-12-02&to=2026-12-01"} {
		if response := requestBackup(router, http.MethodGet, url+query, nil, ownerCookie); response.Code != http.StatusBadRequest {
			t.Fatalf("%s status = %d body = %s", query, response.Code, response.Body)
		}
	}
}
