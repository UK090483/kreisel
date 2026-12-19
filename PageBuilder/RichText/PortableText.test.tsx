import RichText from "./PortableText";
import { render, screen } from "@testing-library/react";

let key = 0;
const getKey = () => `key_${key++}`;

// minimal Portable Text block
const getBlock = (props: Record<string, unknown>) => ({
  _key: getKey(),
  _type: "block",
  markDefs: [],
  style: "normal",
  children: [{ _type: "span", _key: getKey(), text: "Blaaaa", marks: [] }],
  ...props,
});

describe("<RichText>", () => {
  it.each([
    ["h1", "H1"],
    ["h2", "H2"],
    ["h3", "H3"],
    ["h4", "H4"],
    ["normal", "P"],
  ])("renders style %s as <%s>", (style, tagName) => {
    render(<RichText content={[getBlock({ style })]} />);
    expect(screen.getByText("Blaaaa").tagName).toBe(tagName);
  });

  it("renders a bullet list", () => {
    render(<RichText content={[getBlock({ listItem: "bullet", level: 1 })]} />);
    const list = screen.getByTestId("list");
    expect(list.tagName).toBe("UL");
    expect(list).toHaveClass("list-disc");
    expect(screen.getByTestId("listItem")).toHaveTextContent("Blaaaa");
  });

  it("renders a numbered list", () => {
    render(<RichText content={[getBlock({ listItem: "number", level: 1 })]} />);
    const list = screen.getByTestId("list");
    expect(list).toHaveClass("list-decimal");
    expect(list).not.toHaveClass("list-disc");
    expect(screen.getByTestId("listItem")).toHaveTextContent("Blaaaa");
  });
});
