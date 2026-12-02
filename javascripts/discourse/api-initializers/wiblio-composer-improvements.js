import { apiInitializer } from "discourse/lib/api";
import { applyWiblioArrowShortcut } from "../lib/wiblio-arrow-shortcut";
import wiblioRichEditorExtension from "../lib/wiblio-rich-editor-extension";

const WIBLIO_MARKDOWN_INPUT_SELECTOR =
  "#reply-control textarea.d-editor-input, textarea.chat-composer__input";
const WIBLIO_TITLE_INPUT_SELECTOR = "#reply-title, #edit-title";
const WIBLIO_COMPOSER_INPUT_SELECTOR = `${WIBLIO_MARKDOWN_INPUT_SELECTOR}, ${WIBLIO_TITLE_INPUT_SELECTOR}`;

function handleWiblioComposerInput(event) {
  const input = event.target;

  if (
    !(
      input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement
    ) ||
    !input.matches(WIBLIO_COMPOSER_INPUT_SELECTOR)
  ) {
    return;
  }

  applyWiblioArrowShortcut(input, event, {
    markdown: input.matches(WIBLIO_MARKDOWN_INPUT_SELECTOR),
  });
}

export default apiInitializer((api) => {
  // Capture lets the standard composer input handler receive the replaced value.
  document.addEventListener("input", handleWiblioComposerInput, true);
  api.registerRichEditorExtension(wiblioRichEditorExtension);
});
