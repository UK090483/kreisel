import pageRange from "./pageRange";
import * as React from "react";

interface IPaginationProps {
  page: number;
  itemCount: number;
  onChange: (nextPage: number) => void;
}

const Pagination: React.FunctionComponent<IPaginationProps> = (props) => {
  const { page, itemCount, onChange } = props;

  const chunks = Math.ceil(itemCount / 10);

  const hasNext = page < chunks;
  const hasPrev = page > 1;

  if (chunks <= 1) return null;

  return (
    <nav aria-label="Seiten" className="my-12 flex flex-col items-center">
      <div className="flex text-black">
        <button
          type="button"
          aria-label="Vorherige Seite"
          disabled={!hasPrev}
          onClick={() => onChange(page - 1)}
          className={`ml-1 flex h-8 w-8 items-center justify-center ${
            hasPrev ? "cursor-pointer opacity-100" : "opacity-40"
          }`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="100%"
            height="100%"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="feather feather-chevron-left h-6 w-6"
          >
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
        </button>
        <div className="flex h-8 font-medium ">
          {pageRange(page, chunks).map((item, index) =>
            item === "gap" ? (
              <span
                key={`gap-${index}`}
                aria-hidden="true"
                className="flex w-8 items-center justify-center"
              >
                …
              </span>
            ) : (
              <Item
                onClick={() => onChange(item)}
                active={page === item}
                key={item}
              >
                {item + ""}
              </Item>
            )
          )}
        </div>
        <button
          type="button"
          aria-label="Nächste Seite"
          disabled={!hasNext}
          onClick={() => onChange(page + 1)}
          className={`ml-1 flex h-8 w-8 items-center justify-center ${
            hasNext ? "cursor-pointer opacity-100" : "opacity-40"
          }`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="100%"
            height="100%"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="feather feather-chevron-right h-6 w-6"
          >
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </button>
      </div>
    </nav>
  );
};

export default Pagination;

const Item: React.FC<{
  active: boolean;
  onClick: () => void;
  children?: React.ReactNode;
}> = (props) => {
  const { children, active, onClick } = props;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      aria-label={`Seite ${children}`}
      className={`flex w-8 cursor-pointer items-center justify-center rounded-full leading-5 transition duration-150 ease-in ${
        active ? "bg-primary-light" : ""
      }`}
    >
      {children}
    </button>
  );
};
