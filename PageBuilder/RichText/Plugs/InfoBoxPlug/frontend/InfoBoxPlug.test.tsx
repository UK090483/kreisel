import InfoboxPlug from "./InfoBoxPlug";
import { ImageGalleryPlugResult, infoBoxPlugQuery } from "../InfoBoxPlug.query";
import { renderPageBuilderComponent } from "../../../../../tests/renderWithContext";
import { screen } from "@testing-library/react";

let key = 0;
const getKey = () => `key${key++}`;

const getRow = (text: string) => ({
  _key: getKey(),
  content: [
    {
      _key: getKey(),
      _type: "block",
      style: "normal",
      markDefs: [],
      children: [{ _key: getKey(), _type: "span", marks: [], text }],
    },
  ],
});

const getItem = ({ rows, title = "a" }: { rows: any[]; title?: string }) => ({
  _key: getKey(),
  _type: "imageGalleryItem",
  title,
  bgColor: "blue",
  rows,
});

const render = (blockData?: Record<string, any>) =>
  renderPageBuilderComponent<ImageGalleryPlugResult>({
    Component: InfoboxPlug,
    blockQuery: infoBoxPlugQuery,
    blockData: { _type: "infoBox", ...blockData },
  });

describe("<InfoboxPlug />", () => {
  it("renders nothing without items", async () => {
    const { container } = await render();
    expect(container).toBeEmptyDOMElement();
  });

  it("renders a grid with columns for 4 rows", async () => {
    const { container } = await render({
      rows: 4,
      items: [getItem({ rows: [getRow("row1")] })],
    });
    expect(container.firstChild).toHaveClass(
      "grid",
      "grid-cols-1",
      "lg:grid-cols-2",
      "xl:grid-cols-4"
    );
  });

  it("uses 3 columns when rows is 3", async () => {
    const { container } = await render({
      rows: 3,
      items: [getItem({ rows: [getRow("row1")] })],
    });
    expect(container.firstChild).toHaveClass("grid", "lg:grid-cols-3");
    expect(container.firstChild).not.toHaveClass("xl:grid-cols-4");
  });

  it("renders titles and row contents of all items", async () => {
    const items = ["A", "B", "C", "D", "E"];
    await render({
      rows: 4,
      items: items.map((i) =>
        getItem({
          title: `title_${i}`,
          rows: [getRow(`item_${i}1`), getRow(`item_${i}2`)],
        })
      ),
    });
    items.forEach((i) => {
      // title only in the first row of each item
      expect(screen.getAllByText(`title_${i}`)).toHaveLength(1);
      expect(screen.getByText(`item_${i}1`)).toBeInTheDocument();
      expect(screen.getByText(`item_${i}2`)).toBeInTheDocument();
    });
  });
});
