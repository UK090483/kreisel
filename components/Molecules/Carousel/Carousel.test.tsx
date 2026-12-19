import Carousel from "./Carousel";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// keen-slider positions slides via layout, which jsdom lacks; mock the instance
const slider = { prev: jest.fn(), next: jest.fn() };
let sliderOptions: any;
jest.mock("keen-slider/react", () => {
  const { useEffect, useRef } = jest.requireActual("react");
  return {
    useKeenSlider: (options: any) => {
      sliderOptions = options;
      const instanceRef = useRef(slider);
      useEffect(() => {
        options.created?.();
      }, []); // eslint-disable-line react-hooks/exhaustive-deps
      return [jest.fn(), instanceRef];
    },
  };
});

const items = [1, 2, 3, 4];

const renderCarousel = (
  props?: Partial<React.ComponentProps<typeof Carousel>>
) =>
  render(
    <Carousel {...props}>
      {items.map((i) => (
        <div key={i} className="custom">
          item {i}
        </div>
      ))}
    </Carousel>
  );

describe("<Carousel>", () => {
  beforeEach(() => jest.clearAllMocks());

  it("renders each child as slide in a list", () => {
    renderCarousel();
    const slides = screen.getAllByRole("listitem");
    expect(slides).toHaveLength(items.length);
    slides.forEach((slide, index) => {
      expect(slide).toHaveTextContent(`item ${items[index]}`);
      expect(slide).toHaveClass("keen-slider__slide", "custom");
    });
  });

  it("configures a looping slider with one slide per view by default", () => {
    renderCarousel();
    expect(sliderOptions.loop).toBe(true);
    expect(sliderOptions.slides.perView).toBe(1);
  });

  it("navigates with the previous and next buttons", async () => {
    renderCarousel();
    await userEvent.click(
      screen.getByRole("button", { name: "carousel button previous" })
    );
    expect(slider.prev).toHaveBeenCalledTimes(1);
    await userEvent.click(
      screen.getByRole("button", { name: "carousel button next" })
    );
    expect(slider.next).toHaveBeenCalledTimes(1);
  });

  it("hides the navigation when disabled", () => {
    renderCarousel({ navigation: false });
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
