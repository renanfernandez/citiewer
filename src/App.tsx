import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Check,
  ChevronDown,
  Compass,
  Info,
  Layers3,
  LocateFixed,
  MapPin,
  Minus,
  MousePointer2,
  Plus,
  RotateCcw,
  RotateCw,
  Sun,
  Trees,
  X,
  CarFront,
  Mountain,
  Store,
} from "lucide-react";
import { CityMap, type MapHandle } from "./city/CityMap";
import { loadTerrain } from "./city/terrain";
import { MODEL_PLACE_IDS } from "./city/placeContent";
import { PlaceDetails } from "./components/PlaceDetails";
import { BusinessExplorer } from "./components/BusinessExplorer";
import { BusinessDetails } from "./components/BusinessDetails";
import { useBusinesses } from "./hooks/useBusinesses";
import { filterBusinesses, type Business } from "./city/businesses";
import {
  analyzeBusinessBuildings,
  type AssociationIssue,
  type BusinessBuilding,
} from "./city/businessBuildings";
import type {
  BuildingProperties,
  CityData,
  CityStats,
  Landmark,
  ViewOptions,
} from "./types";

const INITIAL_OPTIONS: ViewOptions = {
  buildings: true,
  trees: true,
  traffic: true,
  labels: true,
  afternoon: false,
};
const number = new Intl.NumberFormat("pt-BR");
const NO_BUSINESSES: Business[] = [];
const NO_BUILDINGS: number[] = [];

function Toggle({
  label,
  active,
  icon: Icon,
  onChange,
}: {
  label: string;
  active: boolean;
  icon: typeof Trees;
  onChange: () => void;
}) {
  return (
    <button
      className="layer-row"
      role="switch"
      aria-checked={active}
      onClick={onChange}
    >
      <span className="layer-name">
        <Icon size={16} strokeWidth={1.6} />
        {label}
      </span>
      <span className={`switch ${active ? "is-on" : ""}`}>
        <span />
      </span>
    </button>
  );
}

export default function App() {
  const [data, setData] = useState<CityData | null>(null);
  const [stats, setStats] = useState<CityStats | null>(null);
  const [error, setError] = useState("");
  const [options, setOptions] = useState(() => ({
    ...INITIAL_OPTIONS,
    traffic: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  }));
  const [aerial, setAerial] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<Landmark | null>(null);
  const [selectedBusiness, setSelectedBusiness] = useState<Business | null>(
    null,
  );
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [businessBuildingScope, setBusinessBuildingScope] = useState<
    number | null
  >(null);
  const [businessEnabled, setBusinessEnabled] = useState(true);
  const [businessQuery, setBusinessQuery] = useState("");
  const [businessCategory, setBusinessCategory] = useState("all");
  const {
    data: businessData,
    error: businessError,
    retry: retryBusinesses,
  } = useBusinesses();
  const filteredBusinesses = useMemo(
    () =>
      filterBusinesses(
        businessData?.places ?? NO_BUSINESSES,
        businessQuery,
        businessCategory,
      ),
    [businessData, businessQuery, businessCategory],
  );
  const businessAssociations = useMemo(
    () =>
      data && businessData
        ? analyzeBusinessBuildings(
            businessData.places,
            data.buildings,
            data.context,
          )
        : {
            matches: new Map<string, BusinessBuilding>(),
            issues: new Map<string, AssociationIssue>(),
          },
    [data, businessData],
  );
  const businessBuildings = businessAssociations.matches;
  const businessBuildingIds = useMemo(
    () => [
      ...new Set<number>(
        filteredBusinesses.flatMap((place) => {
          const match = businessBuildings.get(place.id);
          return match ? [match.buildingId] : [];
        }),
      ),
    ],
    [filteredBusinesses, businessBuildings],
  );
  const catalogResults = useMemo(
    () =>
      businessBuildingScope === null
        ? filteredBusinesses
        : filteredBusinesses.filter(
            (place) =>
              businessBuildings.get(place.id)?.buildingId ===
              businessBuildingScope,
          ),
    [filteredBusinesses, businessBuildings, businessBuildingScope],
  );
  const [selected, setSelected] = useState<BuildingProperties | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [layersOpen, setLayersOpen] = useState(true);
  const map = useRef<MapHandle>(null);
  const about = useRef<HTMLElement>(null);
  const placeOpener = useRef<HTMLElement | null>(null);
  const ready = useCallback((result: CityStats) => setStats(result), []);
  const reportError = useCallback((message: string) => setError(message), []);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      Promise.all(
        ["buildings", "context", "landmarks", "surfaces"].map(async (name) => {
          const response = await fetch(`/data/${name}.json`, {
            signal: controller.signal,
          });
          if (!response.ok)
            throw new Error(`Não foi possível carregar ${name}`);
          return response.json();
        }),
      ),
      loadTerrain(controller.signal),
    ])
      .then(([[buildings, context, landmarks, surfaces], terrain]) =>
        setData({ buildings, context, landmarks, terrain, surfaces }),
      )
      .catch((reason) => {
        if (reason.name !== "AbortError")
          setError(
            "Não foi possível carregar os dados da cidade ou o relevo. Verifique a conexão com o servidor e recarregue.",
          );
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!showInfo) return;
    const previous = document.activeElement as HTMLElement | null;
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const items =
        about.current?.querySelectorAll<HTMLElement>("button, a[href]");
      if (!items?.length) return;
      const first = items[0],
        last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", trapFocus);
    return () => {
      document.removeEventListener("keydown", trapFocus);
      previous?.focus();
    };
  }, [showInfo]);

  useEffect(() => {
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowInfo(false);
        setSelected(null);
        setSelectedPlace(null);
        setSelectedBusiness(null);
        setCatalogOpen(false);
        setBusinessBuildingScope(null);
      }
    };
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, []);

  const toggle = (key: keyof ViewOptions) =>
    setOptions((previous) => ({ ...previous, [key]: !previous[key] }));
  const reset = () => {
    setAerial(false);
    setSelectedPlace(null);
    setSelected(null);
    setSelectedBusiness(null);
    setCatalogOpen(false);
    setBusinessQuery("");
    setBusinessCategory("all");
    setBusinessBuildingScope(null);
    map.current?.reset();
  };
  const focus = (place: Landmark) => {
    if (!selectedPlace)
      placeOpener.current = document.activeElement as HTMLElement | null;
    setSelectedPlace(place);
    setSelectedBusiness(null);
    setCatalogOpen(false);
    setBusinessBuildingScope(null);
    setAerial(false);
    setSelected(null);
    map.current?.focus(place);
  };
  const selectBusiness = (place: Business) => {
    if (!selectedBusiness)
      placeOpener.current = document.activeElement as HTMLElement | null;
    setSelectedBusiness(place);
    setSelectedPlace(null);
    setSelected(null);
    setCatalogOpen(true);
    setBusinessEnabled(true);
    const match = businessBuildings.get(place.id);
    if (match) {
      setAerial(false);
      map.current?.focusBusiness({ ...place, coordinates: match.center });
    }
  };
  const toggleCatalog = () => {
    placeOpener.current = document.activeElement as HTMLElement | null;
    setCatalogOpen((previous) => !previous);
    setSelectedBusiness(null);
    setSelectedPlace(null);
    setSelected(null);
    setBusinessEnabled(true);
    setBusinessBuildingScope(null);
  };
  const openBusinessBuilding = (buildingId: number) => {
    const local = filteredBusinesses.filter(
      (place) => businessBuildings.get(place.id)?.buildingId === buildingId,
    );
    setBusinessBuildingScope(buildingId);
    if (local.length === 1) {
      selectBusiness(local[0]);
      return;
    }
    placeOpener.current = document.activeElement as HTMLElement | null;
    setSelectedBusiness(null);
    setSelectedPlace(null);
    setSelected(null);
    setCatalogOpen(true);
    setAerial(false);
    const first = local[0];
    if (first)
      map.current?.focusBusiness({
        ...first,
        coordinates: businessBuildings.get(first.id)!.center,
      });
  };
  const selectBuilding = (building: BuildingProperties | null) => {
    const placeId = building?.modelKind
      ? MODEL_PLACE_IDS[building.modelKind]
      : undefined;
    const place = placeId
      ? data?.landmarks.find((item) => item.id === placeId)
      : undefined;
    if (place) {
      focus(place);
      return;
    }
    setSelected(building);
    if (building) {
      setSelectedPlace(null);
      setSelectedBusiness(null);
      setCatalogOpen(false);
    }
  };
  const places =
    data?.landmarks
      .slice()
      .sort(
        (a, b) =>
          (a.category === "Igreja" ? -1 : 0) -
          (b.category === "Igreja" ? -1 : 0),
      ) ?? [];

  return (
    <main
      className={`app ${options.afternoon ? "afternoon" : ""} ${selectedPlace || catalogOpen ? "has-place" : ""}`}
    >
      {data && (
        <CityMap
          ref={map}
          data={data}
          options={options}
          onReady={ready}
          onSelect={selectBuilding}
          onPlaceSelect={focus}
          businessBuildingIds={
            businessEnabled ? businessBuildingIds : NO_BUILDINGS
          }
          selectedBusinessBuildingId={
            businessEnabled
              ? selectedBusiness
                ? (businessBuildings.get(selectedBusiness.id)?.buildingId ??
                  null)
                : businessBuildingScope
              : null
          }
          onBusinessBuildingSelect={openBusinessBuilding}
          onError={reportError}
        />
      )}
      <div className="map-vignette" />

      <header className="app-header">
        <a
          className="brand"
          href="#"
          onClick={(event) => {
            event.preventDefault();
            reset();
          }}
          aria-label="Santa Isabel, voltar à vista inicial"
        >
          <span className="brand-symbol">
            <Building2 size={23} strokeWidth={1.4} />
          </span>
          <span className="brand-copy">
            SANTA ISABEL<span>CIDADE EM MINIATURA</span>
          </span>
        </a>
        <div className="header-location">
          <span className="live-dot" />
          CENTRO · SÃO PAULO
          <span className="header-divider" />
          23°19′ S &nbsp; 46°13′ O
        </div>
        <div className="header-actions">
          <button
            className="catalog-toggle"
            aria-label="Comércios e serviços"
            aria-expanded={catalogOpen}
            onClick={toggleCatalog}
          >
            <Store size={17} />
            <span>Comércios e serviços</span>
          </button>
          <button className="about-button" onClick={() => setShowInfo(true)}>
            <Info size={16} />
            Sobre a maquete
          </button>
        </div>
      </header>

      <aside className="explore-panel">
        <div className="eyebrow">
          <span className="tiny-line" /> UM NOVO PONTO DE VISTA
        </div>
        <h1>
          Uma cidade.
          <br />
          Mil pequenos
          <br />
          <em>detalhes.</em>
        </h1>
        <p className="intro">
          As ruas que conectam. As praças que
          <br className="desktop-break" /> acolhem. Explore Santa Isabel
          <br className="desktop-break" /> por uma nova perspectiva.
        </p>
        <div className="area-tag">
          <MapPin size={13} />
          Centro de Santa Isabel, SP
        </div>
        <div className="panel-rule" />
        <div className="places-heading">
          <span>POR ONDE COMEÇAR</span>
          <span>0{places.length}</span>
        </div>
        <nav className="places-list" aria-label="Locais para explorar">
          {places.map((place, index) => (
            <button
              key={place.id}
              className={`place-button ${selectedPlace?.id === place.id ? "active" : ""}`}
              onClick={() => focus(place)}
              disabled={!stats}
            >
              <span className="place-index">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="place-copy">
                <strong>
                  {place.name.replace(
                    "Prefeitura Municipal de Santa Isabel",
                    "Prefeitura Municipal",
                  )}
                </strong>
                <small>
                  {place.category === "Igreja"
                    ? "História & patrimônio"
                    : place.category === "Praça"
                      ? "Encontros & natureza"
                      : "Vida da cidade"}
                </small>
              </span>
              <ArrowUpRight size={15} />
            </button>
          ))}
        </nav>
        <button className="overview-button" onClick={reset} disabled={!stats}>
          Ver toda a maquete
          <ArrowRight size={16} />
        </button>
        <div className="dataset-note">
          <span className="live-dot" />
          GEOGRAFIA REAL. UM OLHAR ILUSTRADO.
        </div>
      </aside>

      {selectedPlace && (
        <PlaceDetails
          place={selectedPlace}
          places={places}
          onSelect={focus}
          returnFocusTo={placeOpener.current}
          onClose={() => setSelectedPlace(null)}
        />
      )}

      {catalogOpen &&
        (selectedBusiness ? (
          <BusinessDetails
            place={selectedBusiness}
            association={businessBuildings.get(selectedBusiness.id)}
            associationIssue={businessAssociations.issues.get(
              selectedBusiness.id,
            )}
            release={businessData?.release ?? ""}
            returnFocusTo={placeOpener.current}
            onBack={() => setSelectedBusiness(null)}
            onClose={() => {
              setSelectedBusiness(null);
              setCatalogOpen(false);
              setBusinessBuildingScope(null);
            }}
          />
        ) : (
          <BusinessExplorer
            places={businessData?.places ?? NO_BUSINESSES}
            results={catalogResults}
            query={businessQuery}
            category={businessCategory}
            enabled={businessEnabled}
            buildingScoped={businessBuildingScope !== null}
            onClearBuilding={() => setBusinessBuildingScope(null)}
            associatedCount={businessBuildings.size}
            loading={!businessData}
            error={businessError}
            onRetry={retryBusinesses}
            onQuery={setBusinessQuery}
            onCategory={setBusinessCategory}
            onEnabled={setBusinessEnabled}
            onSelect={selectBusiness}
            onClose={() => {
              setCatalogOpen(false);
              setBusinessBuildingScope(null);
            }}
            returnFocusTo={placeOpener.current}
          />
        ))}

      <div className="view-controls">
        <div className="view-tabs" aria-label="Modo de visualização">
          <button
            className={!aerial ? "active" : ""}
            onClick={() => {
              setAerial(false);
              map.current?.aerial(false);
            }}
            aria-pressed={!aerial}
          >
            <Building2 size={14} />
            Maquete 3D
          </button>
          <button
            className={aerial ? "active" : ""}
            onClick={() => {
              setAerial(true);
              map.current?.aerial(true);
            }}
            aria-pressed={aerial}
          >
            Vista aérea
          </button>
        </div>
        <div className="navigation-controls">
          <div className="compass-controls">
            <button
              title="Girar 15 graus à esquerda"
              aria-label="Girar à esquerda"
              onClick={() => map.current?.rotate(-15)}
            >
              <RotateCcw size={15} />
            </button>
            <button
              title="Orientar para o norte"
              aria-label="Orientar para o norte"
              onClick={() => map.current?.north()}
              className="compass-button"
            >
              <span>N</span>
              <Compass size={27} strokeWidth={1.3} />
            </button>
            <button
              title="Girar 15 graus à direita"
              aria-label="Girar à direita"
              onClick={() => map.current?.rotate(15)}
            >
              <RotateCw size={15} />
            </button>
          </div>
          <div className="zoom-controls">
            <button
              title="Aproximar"
              aria-label="Aproximar"
              onClick={() => map.current?.zoom(0.7)}
            >
              <Plus size={19} />
            </button>
            <span />
            <button
              title="Afastar"
              aria-label="Afastar"
              onClick={() => map.current?.zoom(-0.7)}
            >
              <Minus size={19} />
            </button>
          </div>
          <button
            title="Voltar à vista inicial"
            aria-label="Voltar à vista inicial"
            onClick={reset}
          >
            <LocateFixed size={19} strokeWidth={1.6} />
          </button>
        </div>
      </div>

      <section
        className={`layers-panel ${layersOpen ? "" : "collapsed"}`}
        aria-label="Camadas da maquete"
      >
        <button
          className="layers-title"
          onClick={() => setLayersOpen(!layersOpen)}
          aria-expanded={layersOpen}
        >
          <span>
            <Layers3 size={17} />
            Sua perspectiva
          </span>
          <ChevronDown size={16} />
        </button>
        {layersOpen && (
          <>
            <div className="layer-options">
              <Toggle
                label="Comércios e serviços"
                active={businessEnabled}
                icon={Store}
                onChange={() => {
                  setBusinessEnabled((value) => !value);
                  setSelectedBusiness(null);
                }}
              />
              <Toggle
                label="Construções"
                active={options.buildings}
                icon={Building2}
                onChange={() => toggle("buildings")}
              />
              <Toggle
                label="Árvores"
                active={options.trees}
                icon={Trees}
                onChange={() => toggle("trees")}
              />
              <Toggle
                label="Trânsito ilustrativo"
                active={options.traffic}
                icon={CarFront}
                onChange={() => toggle("traffic")}
              />
              <Toggle
                label="Locais de interesse"
                active={options.labels}
                icon={MapPin}
                onChange={() => toggle("labels")}
              />
            </div>
            <div className="terrain-summary">
              <Mountain size={17} strokeWidth={1.5} />
              <span>
                Relevo real do centro
                <strong>
                  {data
                    ? `${Math.round(data.terrain.metadata.cityMinElevation)}–${Math.round(data.terrain.metadata.cityMaxElevation)} m`
                    : "Carregando elevação"}
                </strong>
              </span>
              <span className="terrain-scale">1:1</span>
            </div>
            <div className="light-heading">
              <Sun size={14} />A LUZ TRANSFORMA
            </div>
            <div className="light-selector">
              <button
                className={!options.afternoon ? "active" : ""}
                aria-pressed={!options.afternoon}
                onClick={() => setOptions((p) => ({ ...p, afternoon: false }))}
              >
                Manhã{!options.afternoon && <Check size={12} />}
              </button>
              <button
                className={options.afternoon ? "active" : ""}
                aria-pressed={options.afternoon}
                onClick={() => setOptions((p) => ({ ...p, afternoon: true }))}
              >
                Fim de tarde{options.afternoon && <Check size={12} />}
              </button>
            </div>
            <p className="light-caption">
              {options.afternoon
                ? "Luz dourada · Sombras alongadas"
                : "Luz suave · Sombras delicadas"}
            </p>
          </>
        )}
      </section>

      <div className="bottom-bar">
        <div className="scene-stats">
          <span className="stat-number">
            {number.format(stats?.buildings ?? 3549)}
          </span>
          <span>construções</span>
          <span className="stat-divider" />
          <span className="stat-number">1,5</span>
          <span>km² para descobrir</span>
        </div>
        <div className="navigation-hint">
          <MousePointer2 size={14} />
          <span>Arraste para explorar</span>
          <span className="hint-dot">·</span>
          <span>Botão direito para girar</span>
        </div>
      </div>
      <div className="accuracy-note">
        <span />
        Relevo real · Alturas estimadas
      </div>

      {selected && (
        <section
          className="building-card"
          aria-label="Informações da construção"
        >
          <button
            className="close-button"
            aria-label="Fechar informações da construção"
            onClick={() => setSelected(null)}
          >
            <X size={17} />
          </button>
          <span className="eyebrow">
            {selected.modelKind
              ? "PATRIMÔNIO EM DESTAQUE"
              : "UM DETALHE DA CIDADE"}
          </span>
          <h2>{selected.name || "Construção do centro"}</h2>
          <div className="building-metrics">
            <span>
              <strong>
                {Number(selected.height).toLocaleString("pt-BR")} m
              </strong>
              <small>altura estimada</small>
            </span>
            <span>
              <strong>
                {selected.category === "religious"
                  ? "Religioso"
                  : selected.category === "industrial"
                    ? "Industrial"
                    : selected.category === "public"
                      ? "Paço municipal"
                      : "Uso não verificado"}
              </strong>
              <small>classificação ilustrativa</small>
            </span>
          </div>
          <p>
            {selected.modelKind
              ? selected.modelDetails
              : `Contorno: ${selected.source}. Altura e aparência geradas para esta maquete.`}
          </p>
          {selected.referenceUrl && (
            <a
              className="model-reference"
              href={selected.referenceUrl}
              target="_blank"
              rel="noreferrer"
            >
              Ver referência visual
              <ArrowUpRight size={12} />
            </a>
          )}
          {selected.groundElevation !== undefined && (
            <p>
              Elevação do terreno: aproximadamente{" "}
              {Math.round(selected.groundElevation)} m.
            </p>
          )}
        </section>
      )}

      {(!stats || error) && (
        <div className="loading-screen" role="status" aria-live="polite">
          <div className="loading-icon">
            <Building2 size={32} strokeWidth={1.2} />
          </div>
          <span className="eyebrow">SANTA ISABEL EM MINIATURA</span>
          <h2>{error ? "Vamos tentar novamente?" : "A cidade ganha forma."}</h2>
          <p>
            {error || "Preparando o relevo, as ruas e os pequenos detalhes…"}
          </p>
          {error ? (
            <button onClick={() => window.location.reload()}>
              <RotateCcw size={15} />
              Recarregar maquete
            </button>
          ) : (
            <span className="loading-line" />
          )}
        </div>
      )}

      {showInfo && (
        <div className="modal-backdrop" onClick={() => setShowInfo(false)}>
          <section
            ref={about}
            className="about-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="about-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              autoFocus
              className="close-button"
              aria-label="Fechar sobre a maquete"
              onClick={() => setShowInfo(false)}
            >
              <X size={20} />
            </button>
            <div className="modal-symbol">
              <Building2 size={30} strokeWidth={1.3} />
            </div>
            <span className="eyebrow">DADOS ABERTOS, NOVAS PERSPECTIVAS</span>
            <h2 id="about-title">
              Um lugar real.
              <br />
              Uma interpretação em 3D.
            </h2>
            <p>
              Esta maquete usa 3.549 contornos de construções da Overture Maps e
              ruas, praças e cursos d’água do OpenStreetMap, em um recorte de
              aproximadamente 1,5 km² do centro de Santa Isabel.
            </p>
            <p>
              As alturas, os telhados, as árvores e o trânsito são ilustrativos.
              O relevo vem de um modelo de elevação real, sem exagero vertical.
              Os dados não foram validados em campo e não representam um
              levantamento cadastral.
            </p>
            <p>
              A igreja matriz e a prefeitura têm modelos próprios, inspirados em
              fotografias de referência. Elementos como a torre, os vitrais, as
              marquises e os acessos foram interpretados em 3D; as dimensões e
              os detalhes são aproximados.
            </p>
            <p>
              O modelo Terrain Tiles / Mapzen tem amostras espaçadas em
              aproximadamente{" "}
              {data
                ? Math.round(data.terrain.metadata.pixelSizeMetersAtCenter)
                : 18}{" "}
              metros neste recorte; isso não equivale à precisão de um
              levantamento topográfico. Prédios e árvores acompanham o terreno,
              e os veículos seguem suas inclinações.
            </p>
            <div className="source-grid">
              <span>
                CONSTRUÇÕES<strong>Overture · 16 dez. 2026</strong>
                <small>Google Open Buildings, Microsoft e OSM</small>
              </span>
              <span>
                MAPA & LOCAIS<strong>OpenStreetMap</strong>
                <small>© OpenStreetMap contributors · ODbL</small>
              </span>
              <span>
                RELEVO<strong>Terrain Tiles / Mapzen</strong>
                <small>
                  SRTM e GMTED2010 · USGS. Elevações aproximadas de{" "}
                  {data
                    ? `${Math.round(data.terrain.metadata.cityMinElevation)} a ${Math.round(data.terrain.metadata.cityMaxElevation)}`
                    : "641 a 714"}{" "}
                  m no centro.
                </small>
              </span>
            </div>
            <div className="modal-links">
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
              >
                Créditos OpenStreetMap
                <ArrowUpRight size={13} />
              </a>
              <a
                href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md"
                target="_blank"
                rel="noreferrer"
              >
                Fontes do relevo
                <ArrowUpRight size={13} />
              </a>
              <a
                href="https://docs.overturemaps.org/attribution/"
                target="_blank"
                rel="noreferrer"
              >
                Fontes e licenças Overture
                <ArrowUpRight size={13} />
              </a>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
