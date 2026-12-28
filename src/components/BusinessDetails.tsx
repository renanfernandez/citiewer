import { ArrowLeft, ArrowUpRight, MapPin, Phone } from "lucide-react";
import { groupInfo, type Business } from "../city/businesses";
import { DetailsPanel } from "./DetailsPanel";
import {
  ASSOCIATION_ISSUES,
  type AssociationIssue,
  type BusinessBuilding,
} from "../city/businessBuildings";

export function BusinessDetails({
  place,
  association,
  associationIssue,
  release,
  onBack,
  onClose,
  returnFocusTo,
}: {
  place: Business;
  association?: BusinessBuilding;
  associationIssue?: AssociationIssue;
  release: string;
  onBack: () => void;
  onClose: () => void;
  returnFocusTo: HTMLElement | null;
}) {
  const contacts =
    place.phones.length +
    place.websites.length +
    place.socials.length +
    place.emails.length;
  const dates = place.sources
    .map((source) => source.updated?.slice(0, 10))
    .filter(
      (date): date is string => !!date && /^\d{4}-\d{2}-\d{2}$/.test(date),
    )
    .sort();
  const updated = dates.at(-1)?.split("-").reverse().join("/");
  return (
    <DetailsPanel
      title={place.name}
      category={groupInfo(place.group).label}
      onClose={onClose}
      returnFocusTo={returnFocusTo}
    >
      <button className="catalog-back" onClick={onBack}>
        <ArrowLeft size={14} />
        Voltar à busca
      </button>
      <p className="place-location">
        <MapPin size={15} />
        {place.address || "Endereço não informado na base"}
      </p>
      <p className="place-editorial-note">
        {association ? (
          <>
            Rua compatível com o prédio: {association.street}.{" "}
            {association.numberMatched
              ? "Rua e número coincidem com o endereço da construção no OpenStreetMap."
              : "O número de porta ainda não foi confirmado na construção."}{" "}
            {association.kind === "nearby"
              ? `Vínculo aproximado, a ${Math.round(association.distance)} m do ponto cadastrado.`
              : "O ponto cadastrado está dentro do contorno."}{" "}
            A ocupação ainda precisa de confirmação.
          </>
        ) : (
          <>
            {associationIssue
              ? ASSOCIATION_ISSUES[associationIssue]
              : "Não há evidência suficiente para identificar a construção."}{" "}
            Por isso, este cadastro permanece sem prédio associado.
          </>
        )}
      </p>
      <h3>Contatos e presença online</h3>
      {!contacts && <p>Este cadastro ainda não tem contatos disponíveis.</p>}
      <div className="business-contacts">
        {place.phones.map((phone) => (
          <a key={phone} href={`tel:${phone.replace(/[^+\d]/g, "")}`}>
            <Phone size={14} />
            {phone}
          </a>
        ))}
        {place.websites.map((url, index) => (
          <a key={url} href={url} target="_blank" rel="noreferrer">
            {place.websites.length > 1 ? `Site ${index + 1}` : "Visitar site"}
            <ArrowUpRight size={13} />
          </a>
        ))}
        {place.socials.map((url, index) => (
          <a key={url} href={url} target="_blank" rel="noreferrer">
            {new URL(url).hostname.replace(/^www\./, "")}{" "}
            {place.socials.length > 1 ? index + 1 : ""}
            <ArrowUpRight size={13} />
          </a>
        ))}
        {place.emails.map((email) => (
          <a key={email} href={`mailto:${encodeURIComponent(email)}`}>
            {email}
            <ArrowUpRight size={13} />
          </a>
        ))}
      </div>
      <p className="place-editorial-note">
        Cadastro da Overture, sem confirmação em campo. Endereço, contatos e
        atividade podem ter mudado. Consulte o estabelecimento antes de ir.
        {place.confidence !== null && place.confidence < 0.5
          ? " Este registro tem menor confiança na base."
          : ""}
      </p>
      <footer>
        <h3>Origem dos dados</h3>
        <p>
          Overture Maps · versão {release}
          {updated && (
            <>
              <br />
              Atualização informada pela fonte: {updated}
            </>
          )}
        </p>
        <ul>
          {place.sources.map((source) => (
            <li key={`${source.dataset}-${source.updated}`}>
              {source.dataset}
              {source.license ? ` · ${source.license}` : ""}
            </li>
          ))}
        </ul>
        <a
          href="https://docs.overturemaps.org/guides/places/"
          target="_blank"
          rel="noreferrer"
        >
          Sobre a base de locais
          <ArrowUpRight size={13} />
        </a>
        <a
          href={`https://www.openstreetmap.org/?mlat=${place.coordinates[1]}&mlon=${place.coordinates[0]}#map=19/${place.coordinates[1]}/${place.coordinates[0]}`}
          target="_blank"
          rel="noreferrer"
        >
          Ver localização no OpenStreetMap
          <ArrowUpRight size={13} />
        </a>
        <small>
          A posição indica um local cadastrado; não identifica necessariamente
          todo o prédio.
        </small>
      </footer>
    </DetailsPanel>
  );
}
