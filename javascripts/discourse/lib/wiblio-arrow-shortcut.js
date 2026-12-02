export const WIBLIO_ARROW_SHORTCUT = "-->";
export const WIBLIO_RIGHT_ARROW = "→";

const WIBLIO_ARROW_INPUT_TYPES = new Set([
  "insertCompositionText",
  "insertReplacementText",
  "insertText",
]);

function activeFenceAt(value, position) {
  let activeFence;

  for (const line of value.slice(0, position).split("\n")) {
    const match = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);

    if (!match) {
      continue;
    }

    const marker = match[1];
    const markerCharacter = marker[0];

    if (!activeFence) {
      activeFence = {
        character: markerCharacter,
        length: marker.length,
      };
    } else if (
      markerCharacter === activeFence.character &&
      marker.length >= activeFence.length &&
      match[2].trim() === ""
    ) {
      activeFence = undefined;
    }
  }

  return activeFence;
}

function hasUnclosedBacktick(value) {
  let activeDelimiterLength;

  for (let index = 0; index < value.length; index++) {
    if (value[index] !== "`") {
      continue;
    }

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

  return Boolean(activeDelimiterLength);
}

export function isWiblioMarkdownCode(value, position) {
  if (activeFenceAt(value, position)) {
    return true;
  }

  const lineStart = value.lastIndexOf("\n", position - 1) + 1;
  const currentLine = value.slice(lineStart, position);

  return /^(?: {4}|\t)/.test(currentLine) || hasUnclosedBacktick(currentLine);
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
