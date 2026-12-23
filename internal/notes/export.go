// Package notes builds the archive in which a user downloads their notes.
package notes

import (
	"archive/zip"
	"fmt"
	"io"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/vladwithcode/tasktracker/internal/db"
)

// File systems allow 255 bytes per name. The time, a duplicate number and the
// extension need the rest.
const maxTitleBytes = 200

// WriteArchive writes a zip with one text file per note, in a folder per
// creation day of the app's time zone.
func WriteArchive(w io.Writer, notes []db.Note) error {
	archive := zip.NewWriter(w)
	used := make(map[string]bool, len(notes))
	for i := range notes {
		note := &notes[i]
		entry, err := archive.CreateHeader(&zip.FileHeader{
			Name:     uniquePath(used, note),
			Method:   zip.Deflate,
			Modified: note.UpdatedAt.In(time.Local),
		})
		if err != nil {
			return err
		}
		if _, err := io.WriteString(entry, fileText(note)); err != nil {
			return err
		}
	}
	return archive.Close()
}

func fileText(note *db.Note) string {
	if note.Title == "" {
		return note.Content + "\n"
	}
	return note.Title + "\n\n" + note.Content + "\n"
}

// uniquePath numbers repeated names. Windows and macOS ignore case, so names
// that only differ in it would overwrite each other when extracted.
func uniquePath(used map[string]bool, note *db.Note) string {
	base := note.CreatedAt.In(time.Local).Format("2006-01-02/15-04")
	if title := fileTitle(note.Title); title != "" {
		base += " " + title
	}

	path := base + ".txt"
	for number := 2; used[strings.ToLower(path)]; number++ {
		path = fmt.Sprintf("%s (%d).txt", base, number)
	}
	used[strings.ToLower(path)] = true
	return path
}

// fileTitle makes a title safe as part of a file name on any system. Without
// slashes it cannot leave the folder of its day either.
func fileTitle(title string) string {
	safe := strings.Map(func(r rune) rune {
		switch {
		case strings.ContainsRune(`/\:`, r):
			return '-'
		case strings.ContainsRune(`<>"|?*`, r), unicode.IsControl(r), unicode.Is(unicode.Bidi_Control, r):
			return -1
		}
		return r
	}, title)

	if len(safe) > maxTitleBytes {
		end := maxTitleBytes
		for !utf8.RuneStart(safe[end]) {
			end--
		}
		safe = safe[:end]
	}
	return strings.Trim(safe, " .")
}
