// Package ffi holds the Go the blog's Ard code calls.
package ffi

import (
	"github.com/yuin/goldmark"
	"github.com/yuin/goldmark/extension"
	"github.com/yuin/goldmark/renderer/html"
)

// Trusted renders GitHub Flavored Markdown and keeps raw HTML, such as the
// gist embeds in posts. Only for Markdown the author wrote: the posts and
// pages in this repository.
func Trusted() goldmark.Markdown {
	return goldmark.New(
		goldmark.WithExtensions(extension.GFM),
		goldmark.WithRendererOptions(html.WithUnsafe()),
	)
}
