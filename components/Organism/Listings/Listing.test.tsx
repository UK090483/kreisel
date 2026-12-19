import Listing from "./Listing";
import {
  renderPageBuilderComponent,
  testImageRef,
} from "../../../tests/renderWithContext";
import { listingBlockQuery } from "PageBuilder/Blocks/listingBlock/listingBlock.query";
import { act, fireEvent, screen } from "@testing-library/react";
import { ComponentProps } from "react";

type Props = ComponentProps<typeof Listing>;

const render = ({
  blockData,
  dataSet,
}: {
  blockData?: Record<string, any>;
  dataSet?: any[];
}) =>
  renderPageBuilderComponent<Props>({
    Component: Listing,
    blockQuery: listingBlockQuery,
    dataSet,
    blockData: { _key: "key", _type: "listing", ...blockData },
  });

const people = [
  {
    _type: "person",
    _id: "personId1",
    name: "person1",
    position: "position1",
    avatar: testImageRef,
  },
  {
    _type: "person",
    _id: "personId2",
    name: "person2",
    position: "position2",
    description: "description2",
  },
];

const peopleItems = [
  { _key: "a", _ref: "personId1", _type: "reference" },
  { _key: "b", _ref: "personId2", _type: "reference" },
];

describe("<Listing /> custom", () => {
  it("renders custom cards", async () => {
    await render({
      blockData: {
        contentType: "custom",
        customVariant: "smallCard",
        customItems: [
          {
            _key: "ww",
            title: "Title",
            description: "Description",
            image: testImageRef,
          },
          { _key: "dd", title: "bla" },
        ],
      },
    });
    expect(screen.getByText("Title")).toBeInTheDocument();
    expect(screen.getByText("Description")).toBeInTheDocument();
    expect(screen.getByText("bla")).toBeInTheDocument();
  });
});

describe("<Listing /> people", () => {
  afterEach(() => jest.useRealTimers());

  it("resolves referenced people and renders name and position", async () => {
    await render({
      dataSet: people,
      blockData: { contentType: "people", peopleItems },
    });
    expect(screen.getByText("person1")).toBeInTheDocument();
    expect(screen.getByText("position1")).toBeInTheDocument();
    expect(screen.getByText("person2")).toBeInTheDocument();
    expect(screen.getByText("position2")).toBeInTheDocument();
  });

  it("shows the description as tooltip on hover only", async () => {
    // fake timers keep delayed renders (avatar placeholder, tooltip) inside act
    jest.useFakeTimers();
    await render({
      dataSet: people,
      blockData: { contentType: "people", peopleItems },
    });
    act(() => jest.runOnlyPendingTimers());
    expect(screen.queryByText("description2")).not.toBeInTheDocument();
    // react-tooltip listens on the anchor span; mouseenter does not bubble
    fireEvent.mouseEnter(
      screen.getByText("person2").closest("[data-tooltip-id]")!
    );
    act(() => jest.runOnlyPendingTimers());
    expect(await screen.findByText("description2")).toBeInTheDocument();
  });
});
