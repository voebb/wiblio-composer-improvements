import { settled } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "discourse/tests/helpers/component-test";
import { setupRichEditor } from "discourse/tests/helpers/rich-editor-helper";

module("Integration | Lib | wiblio-rich-editor-extension", function (hooks) {
  setupRenderingTest(hooks);

  test("replaces the shortcut while typing", async function (assert) {
    const [editor] = await setupRichEditor(assert, "--");
    const { view } = editor;
    const endOfParagraph = view.state.doc.content.size - 1;
    const cursor = view.state.selection.constructor.create(
      view.state.doc,
      endOfParagraph
    );
    view.dispatch(view.state.tr.setSelection(cursor));

    const handled = view.someProp("handleTextInput", (handler) =>
      handler(view, view.state.selection.from, view.state.selection.to, ">")
    );
    await settled();

    assert.true(handled, "the input rule handles the final character");
    assert.dom(".ProseMirror").hasText("→", "the editor displays the arrow");
    assert.strictEqual(editor.value, "→", "the editor stores the arrow");
  });
});
