"use client";

import Search from "./Search";
import TherapistListItem from "./TherapistListItem";
import Pagination from "./Pagination";
import { TherapistResult } from "./therapist.query";
import Overlay from "./Overlay";
import listHref from "./listHref";
import Section from "components/Atoms/Section/Section";
import Typo from "components/Atoms/Typography/Typography";

import useRouter from "components/Adapter/useRouterAdapter";
import React, { useEffect, useRef, useState } from "react";
import useSWR from "swr";

export interface TherapistListProps {
  offersInternship?: boolean;
}

const itemCount = 10;
//@ts-ignore
const fetcher = (...args) => fetch(...args).then((res) => res.json());

const TherapistList: React.FC<TherapistListProps> = (props) => {
  const { data, error } = useSWR<{ member: TherapistResult[] }>(
    "/api/therapist",
    fetcher
  );

  const items: TherapistResult[] = data?.member || [];

  const [page, setPage] = useState(1);
  const listRef = useRef<HTMLDivElement>(null);
  const { query, push } = useRouter();
  const { therapist, name, plz, city } = query;

  useEffect(() => {
    setPage(1);
  }, [plz]);

  const filteredItems = items.filter((i) => {
    if (typeof name === "string") {
      return [i.firstName?.toLowerCase(), i.name?.toLowerCase()]
        .join(" ")
        .match(name.toLowerCase());
    }
    if (typeof plz === "string") {
      return i.zipCode ? plz.split(",").includes(i.zipCode.slice(0, 2)) : false;
    }

    if (typeof city === "string") {
      return i.city?.toLocaleLowerCase().startsWith(city);
    }
    return true;
  });

  const changePage = (next: number) => {
    setPage(next);
    // coming from the pagination below the list: jump back to its top
    const list = listRef.current;
    if (list && list.getBoundingClientRect().top < 0) {
      list.scrollIntoView({ block: "start" });
    }
  };

  return (
    <>
      <Section className="py-20">
        {data && data.member && <Search data={data.member} />}
        <div ref={listRef} className="scroll-mt-8">
          {error ? (
            <Typo className="py-12 text-center">
              Die Liste konnte nicht geladen werden. Bitte versuche es später
              noch einmal.
            </Typo>
          ) : !data ? (
            <Typo className="py-12 text-center">Lade Einträge …</Typo>
          ) : (
            <>
              <Typo
                className="pt-6 text-center"
                space={false}
                data-testid="therapistCount"
              >
                {filteredItems.length === 1
                  ? "1 Eintrag"
                  : `${filteredItems.length} Einträge`}
              </Typo>
              <Pagination
                itemCount={filteredItems.length}
                page={page}
                onChange={changePage}
              />
              {filteredItems.length === 0 ? (
                <Typo className="py-12 text-center">
                  Keine Einträge für diese Suche.{" "}
                  <button
                    type="button"
                    className="underline"
                    onClick={() =>
                      push(listHref({ slug: query.slug }), undefined, {
                        scroll: false,
                        shallow: true,
                      })
                    }
                  >
                    Suche zurücksetzen
                  </button>
                </Typo>
              ) : (
                <ul className="mt-6">
                  {filteredItems
                    .slice((page - 1) * itemCount, page * itemCount)
                    .map((item) => (
                      <TherapistListItem key={item._id} {...item} />
                    ))}
                </ul>
              )}
              <Pagination
                itemCount={filteredItems.length}
                page={page}
                onChange={changePage}
              />
            </>
          )}
        </div>
      </Section>
      {therapist && (
        // <div className="fixed inset-0 z-10 flex h-screen  w-full items-start justify-center overflow-scroll bg-black bg-opacity-40 pt-32 pb-4">
        <Overlay items={items} therapist={therapist.toString()} />
        // </div>
      )}
    </>
  );
};
export default TherapistList;
