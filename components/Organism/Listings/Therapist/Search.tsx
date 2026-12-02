import { TherapistResult } from "./therapist.query";
import { Dropdown } from "components/Molecules/Inputs/Dropdown";
import { XMarkIcon } from "@heroicons/react/20/solid";
import * as React from "react";
import { useQueryStates, queryTypes } from "next-usequerystate";
interface ISearchProps {
  onChange?: () => void;
  data: TherapistResult[];
}

const Search: React.FunctionComponent<ISearchProps> = (props) => {
  const { data } = props;

  const [query, setQuery] = useQueryStates(
    {
      name: queryTypes.string,
      plz: queryTypes.array(queryTypes.string),
      city: queryTypes.string,
    },
    { history: "replace" }
  );

  const plz = React.useMemo(() => {
    let res: string[] = [];
    data.forEach((i) => {
      if (!i.zipCode) return;
      const zipCode = i.zipCode.slice(0, 2);
      if (!res.includes(zipCode)) {
        res = [...res, zipCode];
      }
    });
    return res.sort();
  }, [data]);

  const handleChange: React.ChangeEventHandler<HTMLInputElement> = (e) => {
    const fieldName = e.target.name;
    const fieldValue = e.target.value;
    setQuery(
      {
        ...query,
        ...{ [fieldName]: fieldValue ? fieldValue : null },
      },
      { scroll: false, shallow: true }
    );
  };

  const selectedPlz = query.plz || [];

  const setPlz = (next: string[]) =>
    setQuery(
      { plz: next.length ? next : null },
      { scroll: false, shallow: true }
    );

  return (
    <div>
      <div className="grid md:grid-cols-2">
        <Dropdown
          items={plz.map((i) => ({ title: i + "...", value: i }))}
          name="PLZ"
          placeHolder="Postleitzahl"
          value={query.plz ? query.plz : undefined}
          onChange={(e) => setPlz(e.map((e) => e.value))}
        />
      </div>
      {selectedPlz.length > 0 && (
        <div
          className="mt-3 flex flex-wrap items-center gap-2"
          data-testid="selectedPlz"
        >
          {selectedPlz.map((i) => (
            <span
              key={i}
              className="flex items-center rounded-full bg-primary-light py-1 pl-3 pr-1 text-sm"
            >
              {i}...
              <button
                type="button"
                aria-label={`PLZ ${i}... entfernen`}
                onClick={() => setPlz(selectedPlz.filter((p) => p !== i))}
                className="ml-1 flex h-7 w-7 items-center justify-center rounded-full hover:bg-white"
              >
                <XMarkIcon className="h-4 w-4" aria-hidden="true" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={() =>
              setQuery(
                { plz: null, name: null, city: null },
                { scroll: false, shallow: true }
              )
            }
            className="px-2 py-1 text-sm underline"
          >
            Alle zurücksetzen
          </button>
        </div>
      )}
    </div>
  );
};

export default Search;
