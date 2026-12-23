package main

import (
	"context"
	"errors"
	"io/fs"
	"log"
	"os"
	"time"

	"github.com/joho/godotenv"
	"github.com/vladwithcode/tasktracker/internal/auth"
	"github.com/vladwithcode/tasktracker/internal/db"
	"github.com/vladwithcode/tasktracker/internal/drive"
	"github.com/vladwithcode/tasktracker/internal/notifications"
	"github.com/vladwithcode/tasktracker/internal/routes"
	tasksvc "github.com/vladwithcode/tasktracker/internal/tasks"
)

const (
	DefaultPort = "8080"
)

func main() {
	err := godotenv.Load()
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		log.Fatalf("error loading env file: %v\n", err)
	}
	globalCtx := context.Background()
	time.Local, err = time.LoadLocation("America/Mexico_City")
	if err != nil {
		log.Printf("failed to load time zone: %v\n", err)
		log.Println("defaulting to UTC")
		time.Local = time.UTC
	}

	conn, err := db.Connect(globalCtx)
	if err != nil {
		log.Fatal(err)
	}
	defer conn.Close()

	auth.SetAuthParameters()

	scheduler := notifications.NewTaskScheduler(globalCtx)
	go scheduler.Start()

	if enabled, interval := tasksvc.TaskGeneratorConfigFromEnv(); enabled {
		generator := tasksvc.NewTaskGenerator(globalCtx, interval)
		go generator.Start()
	} else {
		log.Println("scheduled task generator disabled by ENABLE_TASK_GENERATOR")
	}

	go drive.StartScheduler(globalCtx)

	router := routes.NewRouter()
	port := os.Getenv("PORT")
	if port == "" {
		port = DefaultPort
	}
	err = router.Run(":" + port)
	if err != nil {
		log.Fatalf("Could not start server: %v\n", err)
	}
}
