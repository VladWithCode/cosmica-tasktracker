package routes

import (
	"log"
	"os"
	"testing"
	"time"
)

// The app sets this zone in main.go and the database session uses it too.
// Without it, "today" and clock times depend on the machine running the tests.
func TestMain(m *testing.M) {
	location, err := time.LoadLocation("America/Mexico_City")
	if err != nil {
		log.Fatalf("load app time zone: %v", err)
	}
	time.Local = location
	os.Exit(m.Run())
}
