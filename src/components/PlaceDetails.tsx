import { ArrowUpRight, MapPin } from "lucide-react";
import type { Landmark } from "../types";
import { PLACE_CONTENT } from "../city/placeContent";
import { DetailsPanel } from "./DetailsPanel";

export function PlaceDetails({
  place,
  places,
  onSelect,
  returnFocusTo,
  onClose,
}: {
  place: Landmark;
  places: Landmark[];
  onSelect: (place: Landmark) => void;
  returnFocusTo: HTMLElement | null;
  onClose: () => void;
}) {
  const content = PLACE_CONTENT[place.id];
  if (!content) return null;
  return (
    <DetailsPanel
      title={content.title}
      category={place.category}
      returnFocusTo={returnFocusTo}
      onClose={onClose}
    >
      <p className="place-subtitle">{content.subtitle}</p>
      <label className="place-switcher">
        Explore outro local
        <select
          value={place.id}
          onChange={(event) => {
            const next = places.find((item) => item.id === event.target.value);
            if (next) onSelect(next);
          }}
        >
          {places.map((item) => (
            <option key={item.id} value={item.id}>
              {PLACE_CONTENT[item.id]?.title ?? item.name}
            </option>
          ))}
        </select>
      </label>
      <p className="place-location">
        <MapPin size={15} aria-hidden="true" />
        {content.location}
      </p>
      <h3>História e contexto</h3>
      <p>{content.history}</p>
      <h3>O que observar</h3>
      <ul>
        {content.highlights.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <h3>Planeje sua visita</h3>
      <p>{content.visit}</p>
      {content.note && <p className="place-editorial-note">{content.note}</p>}
      <footer>
        <h3>Fontes e referências</h3>
        {content.sources.map((source) => (
          <a
            key={source.url}
            href={source.url}
            target="_blank"
            rel="noreferrer"
          >
            {source.title}
            <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        ))}
        <small>Pesquisa editorial · 28/12/2026</small>
      </footer>
    </DetailsPanel>
  );
}
