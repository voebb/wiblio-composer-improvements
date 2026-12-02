import { module, test } from "qunit";
import wiblioRichEditorExtension from "../../discourse/lib/wiblio-rich-editor-extension";

module("Unit | Lib | wiblio-rich-editor-extension", function () {
  test("replaces the shortcut with a right arrow", function (assert) {
    const transaction = {
      insertText(text, start, end) {
        return { end, start, text };
      },
    };

    const result = wiblioRichEditorExtension.inputRules.handler(
      { tr: transaction },
      ["-->"],
      10,
      13
    );

    assert.deepEqual(
      result,
      { end: 13, start: 10, text: "→" },
      "the input rule replaces the complete shortcut"
    );
  });
});
