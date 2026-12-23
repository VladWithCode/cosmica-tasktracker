package notes

import (
	"archive/zip"
	"bytes"
	"io"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/vladwithcode/tasktracker/internal/db"
)

func useAppTimeZone(t *testing.T) {
	t.Helper()
	location, err := time.LoadLocation("America/Mexico_City")
	if err != nil {
		t.Fatal(err)
	}
	previous := time.Local
	time.Local = location
	t.Cleanup(func() { time.Local = previous })
}

func openArchive(t *testing.T, notes []db.Note) []*zip.File {
	t.Helper()
	var content bytes.Buffer
	if err := WriteArchive(&content, notes); err != nil {
		t.Fatal(err)
	}
	archive, err := zip.NewReader(bytes.NewReader(content.Bytes()), int64(content.Len()))
	if err != nil {
		t.Fatal(err)
	}
	return archive.File
}

func TestWriteArchiveNames(t *testing.T) {
	useAppTimeZone(t)
	morning := time.Date(2026, 12, 23, 15, 30, 0, 0, time.UTC)
	note := func(title string) db.Note {
		return db.Note{Title: title, Content: "x", CreatedAt: morning, UpdatedAt: morning}
	}

	tests := map[string]struct {
		notes []db.Note
		want  []string
	}{
		"untitled": {[]db.Note{note(""), note("")}, []string{"09-30.txt", "09-30 (2).txt"}},
		"accents":  {[]db.Note{note("Año nuevo: ¿qué sigue?")}, []string{"09-30 Año nuevo- ¿qué sigue.txt"}},
		"repeated, ignoring case": {
			[]db.Note{note("Compras"), note("Compras (2)"), note("COMPRAS")},
			[]string{"09-30 Compras.txt", "09-30 Compras (2).txt", "09-30 COMPRAS (3).txt"},
		},
		"path escape":     {[]db.Note{note(`../../etc/passwd`), note(`..\x`)}, []string{"09-30 -..-etc-passwd.txt", "09-30 -x.txt"}},
		"nothing left":    {[]db.Note{note("...?")}, []string{"09-30.txt"}},
		"trailing dots":   {[]db.Note{note("Pendientes...")}, []string{"09-30 Pendientes.txt"}},
		"hidden controls": {[]db.Note{note("a\x00b\u202ec")}, []string{"09-30 abc.txt"}},
		"long title":      {[]db.Note{note(strings.Repeat("€", 120))}, []string{"09-30 " + strings.Repeat("€", 66) + ".txt"}},
	}
	for name, test := range tests {
		t.Run(name, func(t *testing.T) {
			var got []string
			for _, file := range openArchive(t, test.notes) {
				got = append(got, file.Name)
			}
			want := make([]string, len(test.want))
			for i := range test.want {
				want[i] = "2026-12-23/" + test.want[i]
			}
			if !slices.Equal(got, want) {
				t.Fatalf("names = %q, want %q", got, want)
			}
		})
	}
}

func TestWriteArchiveUsesTheAppDay(t *testing.T) {
	useAppTimeZone(t)
	midnight := time.Date(2026, 12, 23, 6, 0, 0, 0, time.UTC)
	files := openArchive(t, []db.Note{
		{Content: "antes", CreatedAt: midnight.Add(-time.Minute), UpdatedAt: midnight},
		{Content: "después", CreatedAt: midnight, UpdatedAt: midnight},
	})
	if files[0].Name != "2026-12-22/23-59.txt" || files[1].Name != "2026-12-23/00-00.txt" {
		t.Fatalf("names = %q, %q", files[0].Name, files[1].Name)
	}
}

func TestWriteArchiveText(t *testing.T) {
	useAppTimeZone(t)
	created := time.Date(2026, 12, 23, 15, 30, 0, 0, time.UTC)
	edited := created.Add(48 * time.Hour)
	files := openArchive(t, []db.Note{
		{Title: "¿Qué?", Content: "Línea uno\nLínea dos", CreatedAt: created, UpdatedAt: edited},
		{Content: "Sin título", CreatedAt: created, UpdatedAt: created},
	})
	for i, want := range []string{"¿Qué?\n\nLínea uno\nLínea dos\n", "Sin título\n"} {
		reader, err := files[i].Open()
		if err != nil {
			t.Fatal(err)
		}
		content, err := io.ReadAll(reader)
		if err != nil {
			t.Fatal(err)
		}
		if string(content) != want {
			t.Fatalf("content = %q, want %q", content, want)
		}
	}
	if !files[0].Modified.Equal(edited) {
		t.Fatalf("modified = %v, want %v", files[0].Modified, edited)
	}
}
