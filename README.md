# Wiblio composer improvements

A standalone Discourse theme component for small Wiblio composer enhancements.
It works with Foundation and Wiblio; neither Wiblio nor `zlb-community` is a
runtime dependency.

The first enhancement turns a typed `-->` into `→` as soon as the final `>` is
entered. It stores the arrow in topic and private-message titles, topic bodies,
and channel or thread chat messages. Both the Markdown and rich-text topic
composer are supported. Pasted text stays unchanged, and the shortcut is not
replaced inside Markdown code spans or code blocks.

## Installation

Install the component archive through **Admin > Appearance > Themes & components**
and attach it to every parent theme that should use the shortcut. For local
development, run `discourse_theme watch .` in this directory, create a new
component, and attach it to the parent theme. No server restart is required.

## Development

The Markdown composer uses a capture-phase `input` listener so Discourse reads
the replaced value in its standard input handler. The rich-text composer uses a
registered input rule. All component-specific identifiers use the `wiblio`
prefix so future composer improvements can remain isolated here.

Install development dependencies with `pnpm install`, then run `pnpm lint`.
After importing the component into a local Discourse instance, run its browser
tests from the Discourse root:

```sh
bin/qunit --qunit-path /theme-qunit --theme-name wiblio-composer-improvements
```
