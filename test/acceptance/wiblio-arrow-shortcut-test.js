import {
  click,
  fillIn,
  find,
  settled,
  triggerEvent,
  visit,
  waitFor,
} from "@ember/test-helpers";
import { test } from "qunit";
import pretender, {
  parsePostData,
  response,
} from "discourse/tests/helpers/create-pretender";
import { acceptance } from "discourse/tests/helpers/qunit-helpers";

async function typeArrowShortcut(selector, prefix) {
  await fillIn(selector, `${prefix}--`);
  const input = find(selector);
  input.setRangeText(">", input.selectionStart, input.selectionEnd, "end");
  input.dispatchEvent(
    new InputEvent("input", {
      bubbles: true,
      data: ">",
      inputType: "insertText",
    })
  );
  await settled();

  return input;
}

acceptance("Wiblio composer improvements | Arrow shortcut", function (needs) {
  let submittedTitle;

  needs.user();
  needs.settings({ default_composer_category: 1, general_category_id: 1 });
  needs.hooks.beforeEach(function () {
    submittedTitle = undefined;
  });
  needs.pretender((server, helper) => {
    server.post("/posts", (request) => {
      submittedTitle = parsePostData(request.requestBody).title;
      return helper.response({
        success: true,
        action: "create_post",
        post: {
          id: 12345,
          topic_id: 280,
          topic_slug: "internationalization-localization",
        },
      });
    });
  });

  test("stores the arrow in the topic body", async function (assert) {
    await visit("/latest");
    await click("#create-topic");

    const input = await typeArrowShortcut(".d-editor-input", "Direction ");

    assert.dom(input).hasValue("Direction →", "the typed shortcut is replaced");
    assert.strictEqual(
      input.selectionStart,
      "Direction →".length,
      "the cursor remains after the arrow"
    );
    assert.strictEqual(
      this.owner.lookup("service:composer").model.reply,
      "Direction →",
      "the composer model receives the replaced value"
    );
  });

  test("stores the arrow in the topic title", async function (assert) {
    await visit("/latest");
    await click("#create-topic");

    const input = await typeArrowShortcut(
      "#reply-title",
      "This is the direction "
    );

    assert
      .dom(input)
      .hasValue("This is the direction →", "the title shows the arrow");
    assert.strictEqual(
      this.owner.lookup("service:composer").model.title,
      "This is the direction →",
      "the composer model stores the arrow in the title"
    );
    await fillIn(
      ".d-editor-input",
      "This topic body is long enough to submit."
    );
    await click("#reply-control .create");
    assert.strictEqual(
      submittedTitle,
      "This is the direction →",
      "the topic request stores the arrow in the title"
    );
  });

  test("leaves the shortcut unchanged in Markdown code", async function (assert) {
    await visit("/latest");
    await click("#create-topic");

    const input = await typeArrowShortcut(".d-editor-input", "`code ");

    assert
      .dom(input)
      .hasValue("`code -->", "inline code keeps the literal shortcut");
  });

  test("leaves pasted shortcuts unchanged", async function (assert) {
    await visit("/latest");
    await click("#create-topic");

    const input = find(".d-editor-input");
    input.value = "Direction -->";
    input.setSelectionRange(input.value.length, input.value.length);
    await triggerEvent(input, "input", {
      data: "-->",
      inputType: "insertFromPaste",
    });

    assert
      .dom(input)
      .hasValue("Direction -->", "pasted text is not transformed");
  });
});

const CHANNEL_ID = 11;

acceptance(
  "Wiblio composer improvements | Chat arrow shortcut",
  function (needs) {
    let sentMessage;

    needs.user({ has_chat_enabled: true });
    needs.settings({ chat_enabled: true });

    needs.hooks.beforeEach(function () {
      sentMessage = undefined;

      pretender.get("/chat/api/me/channels", () =>
        response({
          direct_message_channels: [],
          public_channels: [
            {
              id: CHANNEL_ID,
              title: "My channel",
              chatable_type: "Category",
              meta: { message_bus_last_ids: {} },
              current_user_membership: { following: true },
              chatable: { color: "ff0000" },
            },
          ],
          meta: { message_bus_last_ids: {} },
          tracking: {},
        })
      );
      pretender.get(`/chat/api/channels/${CHANNEL_ID}/messages`, () =>
        response({ messages: [], meta: {} })
      );
      pretender.post(`/chat/api/channels/${CHANNEL_ID}/drafts`, () =>
        response({})
      );
      pretender.post(`/chat/${CHANNEL_ID}`, (request) => {
        sentMessage = parsePostData(request.requestBody).message;
        return response({ success: "OK" });
      });
    });

    test("stores the arrow in a sent chat message", async function (assert) {
      await visit(`/chat/c/-/${CHANNEL_ID}`);
      await waitFor(".chat-composer__input", { timeout: 5000 });

      const input = await typeArrowShortcut(
        ".chat-composer__input",
        "Direction "
      );

      assert
        .dom(input)
        .hasValue("Direction →", "the chat composer shows the arrow");
      await click(".chat-composer .-send");
      assert
        .dom(".chat-message-text .chat-cooked")
        .hasText("Direction →", "the rendered chat message shows the arrow");
      assert.strictEqual(
        sentMessage,
        "Direction →",
        "the chat request stores the arrow"
      );
    });
  }
);
