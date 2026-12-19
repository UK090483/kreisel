import EmbedHTML from "./EmbedHTML";
import { renderPageBuilderComponent } from "../../../../tests/renderWithContext";
import { screen } from "@testing-library/react";

describe("<EmbedHTML />", () => {
  it("renders nothing without html", async () => {
    const { container } = await renderPageBuilderComponent({
      Component: EmbedHTML,
    });
    expect(container).toBeEmptyDOMElement();
  });

  it("renders the html", async () => {
    await renderPageBuilderComponent({
      Component: EmbedHTML,
      props: { html: "<p>testHtml</p>" },
    });
    expect(screen.getByText("testHtml").tagName).toBe("P");
  });
});
