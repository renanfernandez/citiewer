import { useState } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import { BUSINESS_GROUPS, groupInfo, type Business } from "../city/businesses";
import { DetailsPanel } from "./DetailsPanel";

export function BusinessExplorer({
  places,
  results,
  query,
  category,
  enabled,
  loading,
  error,
  onRetry,
  onQuery,
  onCategory,
  onEnabled,
  onSelect,
  onClose,
  returnFocusTo,
  buildingScoped,
  onClearBuilding,
  associatedCount,
}: {
  places: Business[];
  results: Business[];
  query: string;
  category: string;
  enabled: boolean;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onQuery: (query: string) => void;
  onCategory: (category: string) => void;
  onEnabled: (enabled: boolean) => void;
  onSelect: (place: Business) => void;
  onClose: () => void;
  returnFocusTo: HTMLElement | null;
  buildingScoped: boolean;
  onClearBuilding: () => void;
  associatedCount: number;
}) {
  const [limit, setLimit] = useState(40);
  return (
    <DetailsPanel
      title="Comércios e serviços"
      category="EXPLORE O CENTRO"
      returnFocusTo={returnFocusTo}
      onClose={onClose}
    >
      <p className="place-subtitle">
        Encontre lojas, serviços e outros locais da cidade.
      </p>
      {buildingScoped && (
        <div className="building-scope">
          <strong>Possíveis locais nesta construção</strong>
          <p>
            A posição e a rua do endereço são compatíveis. O número de porta e a
            ocupação podem ainda não estar confirmados.
          </p>
          <button className="catalog-back" onClick={onClearBuilding}>
            Buscar em toda a cidade
          </button>
        </div>
      )}
      <label className="catalog-search">
        <span>Buscar por nome</span>
        <div>
          <Search size={16} />
          <input
            type="search"
            value={query}
            placeholder="Ex.: farmácia, padaria, nome…"
            onChange={(event) => {
              setLimit(40);
              onQuery(event.target.value);
            }}
          />
        </div>
      </label>
      <label className="place-switcher">
        Categoria
        <select
          value={category}
          onChange={(event) => {
            setLimit(40);
            onCategory(event.target.value);
          }}
        >
          <option value="all">Todas as categorias ({places.length})</option>
          {BUSINESS_GROUPS.map((group) => (
            <option key={group.id} value={group.id}>
              {group.label} (
              {places.filter((place) => place.group === group.id).length})
            </option>
          ))}
        </select>
      </label>
      <label className="catalog-visibility">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => onEnabled(event.target.checked)}
        />
        Destacar construções com locais
      </label>
      {loading && !error && <p role="status">Carregando os locais…</p>}
      {error ? (
        <div role="alert">
          <p>{error}</p>
          <button className="catalog-back" onClick={onRetry}>
            Tentar novamente
          </button>
        </div>
      ) : (
        !loading && (
          <>
            <p className="catalog-count" role="status">
              {results.length}{" "}
              {results.length === 1 ? "local encontrado" : "locais encontrados"}
            </p>
            {!results.length && (
              <div className="catalog-empty">
                <p>Nenhum local corresponde à busca.</p>
                <button
                  className="catalog-back"
                  onClick={() => {
                    onQuery("");
                    onCategory("all");
                    onClearBuilding();
                  }}
                >
                  Limpar busca e filtros
                </button>
              </div>
            )}
            <ul
              className="business-results"
              aria-label="Resultados de comércios e serviços"
            >
              {results.slice(0, limit).map((place) => (
                <li key={place.id}>
                  <button onClick={() => onSelect(place)}>
                    <span
                      className="business-dot"
                      style={{ background: groupInfo(place.group).color }}
                    />
                    <span>
                      <strong>{place.name}</strong>
                      <small>{groupInfo(place.group).label}</small>
                    </span>
                    <ArrowUpRight size={14} />
                  </button>
                </li>
              ))}
            </ul>
            {results.length > limit && (
              <button
                className="catalog-more"
                onClick={() => setLimit((value) => value + 40)}
              >
                Mostrar mais locais ({Math.min(limit, results.length)} de{" "}
                {results.length})
              </button>
            )}
          </>
        )
      )}
      <p className="catalog-note">
        Clique nas construções com contorno verde para consultar os locais
        associados. {associatedCount} de {places.length} cadastros têm posição e
        rua compatíveis com um prédio. Os demais continuam disponíveis na busca.
        Posição e atividade precisam de confirmação.
      </p>
    </DetailsPanel>
  );
}
