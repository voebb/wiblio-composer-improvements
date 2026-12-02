import { WIBLIO_RIGHT_ARROW } from "./wiblio-arrow-shortcut";

/** @type {import("discourse/lib/composer/rich-editor-extensions").RichEditorExtension} */
const wiblioRichEditorExtension = {
  inputRules: {
    match: /-->$/,
    handler: (state, _match, start, end) =>
      state.tr.insertText(WIBLIO_RIGHT_ARROW, start, end),
    options: { inCode: false },
  },
};

export default wiblioRichEditorExtension;
