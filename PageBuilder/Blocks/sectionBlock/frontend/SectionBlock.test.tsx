import SectionBlock from "./SectionBlock";
import { sectionBlockQuery } from "../SectionBlockQuery";
import {
  renderPageBuilderComponent,
  testImageRef,
} from "../../../../tests/renderWithContext";
import { fireEvent, screen } from "@testing-library/react";

// former cypress/fixtures/sanityContent.json
const content = [
  {
    _key: "9fb40c97f943",
    _type: "block",
    children: [
      { _key: "a836684e47fd", _type: "span", marks: [], text: "TestContent" },
    ],
    markDefs: [],
    style: "h1",
  },
  {
    _key: "dd03d3899174",
    _type: "block",
    children: [
      {
        _key: "a318add6ac98",
        _type: "span",
        marks: [],
        text: "Diagnostik, Förderung, Beratung",
      },
    ],
    markDefs: [],
    style: "h3",
  },
];

const render = (blockData?: Record<string, any>) =>
  renderPageBuilderComponent({
    Component: SectionBlock,
    blockQuery: sectionBlockQuery,
    blockData: { _type: "section", _key: "key", ...blockData },
  });

describe("<SectionBlock />", () => {
  beforeEach(() => {
    // accordion state is kept in sessionStorage; jsdom has no scrollTo
    sessionStorage.clear();
    window.scrollTo = jest.fn();
  });

  it("renders content next to the image in a two column grid", async () => {
    await render({ content, image: testImageRef });

    const heading = screen.getByText("TestContent");
    expect(heading.tagName).toBe("H1");

    const grid = heading.closest(".grid");
    expect(grid).toHaveClass("grid-cols-1", "lg:grid-cols-2");

    const img = screen.getByRole("img");
    expect(grid).toContainElement(img);
    expect(img.parentElement).toHaveClass("aspect-w-16", "aspect-h-9");
    expect(img.style.position).toBe("absolute");
  });

  it("renders content without grid when there is no image", async () => {
    const { container } = await render({ content });
    expect(screen.getByText("TestContent")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(container.querySelector(".grid")).toBeNull();
  });

  it("renders as closed accordion that opens on click", async () => {
    const { container } = await render({
      content,
      image: testImageRef,
      type: "accordion",
      title: "AccordionTitle",
    });

    const accordion = container.querySelector("[data-container-open]");
    const button = screen.getByRole("button", { name: "AccordionTitle" });

    expect(accordion).toHaveAttribute("data-container-open", "false");
    // closed: clipped to the header height, content stays in the DOM
    expect(accordion).toHaveStyle({ maxHeight: "64px" });
    expect(accordion).toContainElement(screen.getByText("TestContent"));

    fireEvent.click(button);
    expect(accordion).toHaveAttribute("data-container-open", "true");
    expect(sessionStorage.getItem("accordion_key")).toBe("true");

    fireEvent.click(button);
    expect(accordion).toHaveAttribute("data-container-open", "false");
  });

  it("is not an accordion without type accordion", async () => {
    const { container } = await render({ content, title: "Title" });
    expect(container.querySelector("[data-container-open]")).toBeNull();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
