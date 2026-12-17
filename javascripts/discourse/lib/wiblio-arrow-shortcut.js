export const WIBLIO_ARROW_SHORTCUT = "-->";
export const WIBLIO_RIGHT_ARROW = "→";

const WIBLIO_ARROW_INPUT_TYPES = new Set([
  "insertCompositionText",
  "insertReplacementText",
  "insertText",
]);

const LIST_MARKER = /^([-+*]|[0-9]{1,9}[.)])([ \t]+|$)/;

function splitBlockquote(line) {
  let index = 0;
  let contentIndex = 0;
  let depth = 0;
  let tabOffset = 0;
  let indentationOffset = 0;

  while (true) {
    let indentation = 0;
    while (line[index] === " " || line[index] === "\t") {
      indentation +=
        line[index] === "\t" ? 4 - ((indentation + indentationOffset) % 4) : 1;
      index++;
    }

    if (line[index] !== ">" || indentation >= 4) {
      return {
        content: line.slice(contentIndex),
        depth,
        indentation,
        tabOffset,
      };
    }

    depth++;
    index++;
    const whitespace = line[index];
    const hasSeparator = whitespace === " " || whitespace === "\t";
    contentIndex = index + Number(hasSeparator);
    const markerColumn = indentation + 1;
    // The marker consumes one column of its separator. If the tab spans
    // further, count its remaining columns as indentation in this quote.
    const quotedTab = Number(
      whitespace === "\t" && (tabOffset + markerColumn) % 4 !== 3
    );
    index = contentIndex - quotedTab;
    indentationOffset = tabOffset + markerColumn + Number(hasSeparator);
    tabOffset = markerColumn + Number(hasSeparator);
  }
}

function activeFenceAt(value, position) {
  let activeFence;

  for (const rawLine of value.slice(0, position).split("\n")) {
    const {
      content: line,
      depth: quoteDepth,
      indentation,
    } = splitBlockquote(rawLine);
    if (activeFence && quoteDepth < activeFence.quoteDepth) {
      // A fenced block cannot continue outside its containing blockquote.
      activeFence = undefined;
    }

    const match =
      indentation < 4 && line.trimStart().match(/^(`{3,}|~{3,})(.*)$/);

    if (!match) {
      continue;
    }

    const marker = match[1];
    const markerCharacter = marker[0];

    if (!activeFence) {
      activeFence = {
        character: markerCharacter,
        length: marker.length,
        quoteDepth,
      };
    } else if (
      quoteDepth === activeFence.quoteDepth &&
      markerCharacter === activeFence.character &&
      marker.length >= activeFence.length &&
      match[2].trim() === ""
    ) {
      activeFence = undefined;
    }
  }

  return activeFence;
}

function unclosedBacktickLength(value) {
  let activeDelimiterLength;

  for (let index = 0; index < value.length; index++) {
    if (value[index] !== "`") {
      continue;
    }

    if (!activeDelimiterLength) {
      let precedingBackslashes = 0;
      for (
        let cursor = index - 1;
        cursor >= 0 && value[cursor] === "\\";
        cursor--
      ) {
        precedingBackslashes++;
      }

      if (precedingBackslashes % 2 === 1) {
        continue;
      }
    }

    let delimiterLength = 1;
    while (value[index + delimiterLength] === "`") {
      delimiterLength++;
    }

    if (activeDelimiterLength === delimiterLength) {
      activeDelimiterLength = undefined;
    } else if (!activeDelimiterLength) {
      activeDelimiterLength = delimiterLength;
    }

    index += delimiterLength - 1;
  }

  return activeDelimiterLength;
}

function isBlockBoundary(text) {
  return (
    /^(?:```|~~~|#{1,6}(?:[ \t]|$))/.test(text) ||
    /^([-*_])(?:[ \t]*\1){2,}$/.test(text)
  );
}

function listContentIndentation(value, lineStart, quoteDepth, indentation) {
  const priorLines = value.slice(0, Math.max(0, lineStart - 1)).split("\n");

  for (let index = priorLines.length - 1; index >= 0; index--) {
    const line = splitBlockquote(priorLines[index]);
    if (line.depth !== quoteDepth) {
      break;
    }

    const text = line.content.trimStart();
    if (!text || line.indentation >= indentation) {
      continue;
    }

    if (isBlockBoundary(text.trimEnd())) {
      break;
    }

    const marker = LIST_MARKER.exec(text);
    if (marker) {
      const [prefix, symbol, whitespace] = marker;
      const markerEnd = line.indentation + symbol.length;
      const empty = prefix.length === text.length;
      const nextLine = priorLines[index + 1];

      // A blank line directly after an empty marker ends that list item.
      if (
        empty &&
        nextLine !== undefined &&
        !splitBlockquote(nextLine).content.trim()
      ) {
        break;
      }

      let offset = markerEnd;
      for (const character of whitespace) {
        offset += character === "\t" ? 4 - ((offset + line.tabOffset) % 4) : 1;
      }
      const padding = offset - markerEnd;
      const contentIndentation =
        markerEnd + (empty || padding > 4 ? 1 : padding);
      if (contentIndentation <= indentation) {
        return contentIndentation;
      }
    }

    if (line.indentation === 0) {
      break;
    }
  }

  return 0;
}

function precedingParagraph(value, lineStart, quoteDepth) {
  const precedingLines = value
    .slice(0, Math.max(0, lineStart - 1))
    .split("\n")
    .map(splitBlockquote);
  let paragraphStart = precedingLines.length;

  for (let index = precedingLines.length - 1; index >= 0; index--) {
    const { content, depth, indentation } = precedingLines[index];
    const text = content.trim();
    if (!text || (depth && depth !== quoteDepth)) {
      break;
    }

    if (indentation < 4) {
      const previous = precedingLines[index - 1];
      const isSetextUnderline =
        /^=+$/.test(text) &&
        previous?.depth === depth &&
        previous.indentation < 4 &&
        previous.content.trim() &&
        !isBlockBoundary(previous.content.trim());
      if (
        isBlockBoundary(text) ||
        isSetextUnderline ||
        LIST_MARKER.exec(text)?.[0] === text
      ) {
        break;
      }
      if (depth === quoteDepth) {
        paragraphStart = index;
      }
    }
  }

  return precedingLines
    .slice(paragraphStart)
    .map(({ content }) => content)
    .join("\n");
}

function hasMatchingBackticks(value, length) {
  return [...value.matchAll(/`+/g)].some(
    ([delimiter]) => delimiter.length === length
  );
}

function closesInParagraph(value, position, lineEnd, quoteDepth, length) {
  if (hasMatchingBackticks(value.slice(position, lineEnd), length)) {
    return true;
  }

  for (const rawLine of value.slice(lineEnd + 1).split("\n")) {
    const { content, depth, indentation } = splitBlockquote(rawLine);
    const text = content.trim();
    if (
      !text ||
      (depth && depth !== quoteDepth) ||
      (indentation < 4 && isBlockBoundary(text))
    ) {
      return false;
    }
    if (hasMatchingBackticks(content, length)) {
      return true;
    }
  }

  return false;
}

export function isWiblioMarkdownCode(value, position) {
  const lineStart = value.lastIndexOf("\n", position - 1) + 1;
  const nextLine = value.indexOf("\n", position);
  const lineEnd = nextLine === -1 ? value.length : nextLine;

  // Trailing text, including the shortcut itself, invalidates a closing fence.
  if (activeFenceAt(value, lineEnd)) {
    return true;
  }

  const currentLine = value.slice(lineStart, position);
  const { content, depth, indentation } = splitBlockquote(currentLine);
  const paragraph =
    indentation < 4 && isBlockBoundary(content.trim())
      ? ""
      : precedingParagraph(value, lineStart, depth);

  // Indentation cannot interrupt a paragraph already in progress.
  if (indentation >= 4 && !paragraph) {
    const listIndentation = listContentIndentation(
      value,
      lineStart,
      depth,
      indentation
    );
    if (indentation - listIndentation >= 4) {
      return true;
    }
  }

  const currentDelimiter = unclosedBacktickLength(content);
  if (!paragraph) {
    return Boolean(currentDelimiter);
  }

  const openDelimiter = unclosedBacktickLength(`${paragraph}\n${content}`);
  if (!openDelimiter) {
    return false;
  }

  if (currentDelimiter) {
    return true;
  }

  // A delimiter on a previous line can also enclose the cursor. Require
  // a matching closer when the shortcut is typed into an existing span.
  return closesInParagraph(value, position, lineEnd, depth, openDelimiter);
}

export function applyWiblioArrowShortcut(
  input,
  event,
  { markdown = true } = {}
) {
  if (
    event.isComposing ||
    (event.inputType && !WIBLIO_ARROW_INPUT_TYPES.has(event.inputType)) ||
    (typeof event.data === "string" && !event.data.endsWith(">")) ||
    input.selectionStart !== input.selectionEnd
  ) {
    return false;
  }

  const shortcutEnd = input.selectionStart;
  const shortcutStart = shortcutEnd - WIBLIO_ARROW_SHORTCUT.length;

  if (
    shortcutStart < 0 ||
    input.value.slice(shortcutStart, shortcutEnd) !== WIBLIO_ARROW_SHORTCUT ||
    (markdown && isWiblioMarkdownCode(input.value, shortcutStart))
  ) {
    return false;
  }

  input.setRangeText(WIBLIO_RIGHT_ARROW, shortcutStart, shortcutEnd, "end");

  return true;
}
