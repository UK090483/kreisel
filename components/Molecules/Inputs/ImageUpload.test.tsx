import { ImageUpload } from "./ImageUpload";
import { testImageAsset } from "../../../tests/renderWithContext";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const imageUrl = testImageAsset.url;

const renderUpload = (image?: string) => {
  const onSave = jest.fn().mockResolvedValue(true);
  const onErase = jest.fn().mockResolvedValue(true);
  const result = render(
    <ImageUpload name="image" image={image} onSave={onSave} onErase={onErase} />
  );
  return { ...result, onSave, onErase };
};

describe("<ImageUpload>", () => {
  it("shows placeholder and upload button without image", () => {
    const { container } = renderUpload();
    expect(screen.getByTestId("imagePlaceholder")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "upload Image" })
    ).toBeInTheDocument();
    expect(container.querySelector("img")).not.toBeInTheDocument();
  });

  it("shows the image with update and remove buttons", () => {
    const { container } = renderUpload(imageUrl);
    expect(container.querySelector("img")).toHaveAttribute("src", imageUrl);
    expect(
      screen.getByRole("button", { name: "update Image" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "remove Image" })
    ).toBeInTheDocument();
    expect(screen.queryByTestId("imagePlaceholder")).not.toBeInTheDocument();
  });

  it("erases the image", async () => {
    const { container, onErase } = renderUpload(imageUrl);
    await userEvent.click(screen.getByRole("button", { name: "remove Image" }));

    expect(onErase).toHaveBeenCalledTimes(1);
    expect(await screen.findByTestId("imagePlaceholder")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "upload Image" })
    ).toBeInTheDocument();
    expect(container.querySelector("img")).not.toBeInTheDocument();
  });

  describe("selecting a file", () => {
    const previewUrl = "blob:preview";
    const originalCreateObjectURL = URL.createObjectURL;

    // jsdom has no URL.createObjectURL
    beforeEach(() => {
      URL.createObjectURL = jest.fn(() => previewUrl);
    });
    afterEach(() => {
      URL.createObjectURL = originalCreateObjectURL;
    });

    it("previews and saves the selected file", async () => {
      const { container, onSave } = renderUpload(imageUrl);
      const file = new File(["png"], "image.png", { type: "image/png" });
      const input = container.querySelector(
        "input[type=file]"
      ) as HTMLInputElement;

      await userEvent.upload(input, file);

      expect(container.querySelector("img")).toHaveAttribute("src", previewUrl);
      expect(
        screen.getByRole("button", { name: "abort changing Image" })
      ).toBeInTheDocument();

      await userEvent.click(
        screen.getByRole("button", { name: "update Image" })
      );

      expect(onSave).toHaveBeenCalledWith({ url: previewUrl, file });
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: "remove Image" })
        ).toBeInTheDocument()
      );
    });
  });
});
