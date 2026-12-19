import ImagePlug from "./ImagePlug";
import { ImagePlugQuery, ImagePlugProps } from "./imagePlugQuery";
import {
  renderPageBuilderComponent,
  testImageAsset,
  testImageRef,
} from "../../../../tests/renderWithContext";
import { screen } from "@testing-library/react";

const render = (blockData?: Partial<ImagePlugProps> | Record<string, any>) =>
  renderPageBuilderComponent<ImagePlugProps>({
    Component: ImagePlug,
    blockQuery: ImagePlugQuery,
    blockData: { _type: "imagePlug", ...blockData },
  });

// outer wrapper that carries the width classes
const getWrapper = (container: HTMLElement) =>
  container.querySelector("#image") as HTMLElement;

describe("<ImagePlug />", () => {
  it("renders nothing without image", async () => {
    const { container } = await render();
    expect(container).toBeEmptyDOMElement();
  });

  it("renders the referenced image", async () => {
    await render({ image: testImageRef });
    const img = screen.getByRole("img");
    expect(img.getAttribute("src")).toContain(testImageAsset.url);
    expect(img).toHaveAttribute("width", "1300");
    expect(img).toHaveAttribute("height", "339");
  });

  const widths: [ImagePlugProps["customWidth"], string, number][] = [
    ["1/4", "sm:w-1/4", 25],
    ["1/3", "sm:w-1/3", 33],
    ["1/2", "sm:w-1/2", 50],
    ["2/3", "sm:w-2/3", 66],
  ];

  it.each(widths)(
    "renders width %s full on mobile and as fraction from sm",
    async (customWidth, className, vw) => {
      const { container } = await render({ image: testImageRef, customWidth });
      expect(getWrapper(container)).toHaveClass("w-full", className);
      expect(screen.getByRole("img")).toHaveAttribute(
        "sizes",
        expect.stringContaining(`${vw}vw`)
      );
    }
  );

  it("renders full width without sm fraction", async () => {
    const { container } = await render({
      image: testImageRef,
      customWidth: "full",
    });
    expect(getWrapper(container)).toHaveClass("w-full");
    expect(getWrapper(container).className).not.toMatch(/sm:w-/);
    expect(screen.getByRole("img")).toHaveAttribute(
      "sizes",
      expect.stringContaining("100vw")
    );
  });

  it("defaults to 1/4 width", async () => {
    const { container } = await render({ image: testImageRef });
    expect(getWrapper(container)).toHaveClass("sm:w-1/4");
  });

  const ratios: [ImagePlugProps["ratio"], string, string][] = [
    ["3:2", "aspect-w-3", "aspect-h-2"],
    ["5:9", "aspect-w-5", "aspect-h-9"],
    ["16:9", "aspect-w-16", "aspect-h-9"],
    ["1:1", "aspect-w-1", "aspect-h-1"],
  ];

  it.each(ratios)(
    "renders ratio %s as aspect box with filled image",
    async (ratio, w, h) => {
      await render({ image: testImageRef, ratio, customWidth: "full" });
      const img = screen.getByRole("img");
      expect(img.parentElement).toHaveClass("relative", w, h);
      // fill: no intrinsic size, inline cover wins over the object-fill class
      expect(img).not.toHaveAttribute("width");
      expect(img.style.position).toBe("absolute");
      expect(img.style.objectFit).toBe("cover");
    }
  );

  it("renders without aspect box for ratio auto", async () => {
    const { container } = await render({
      image: testImageRef,
      ratio: "auto",
    });
    const img = screen.getByRole("img");
    expect(img.parentElement).toBe(getWrapper(container));
    expect(img).toHaveAttribute("width", "1300");
  });
});
