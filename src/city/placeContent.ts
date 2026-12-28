export interface PlaceContent {
  title: string;
  subtitle: string;
  history: string;
  highlights: string[];
  location: string;
  visit: string;
  note?: string;
  sources: { title: string; url: string }[];
}

const churchSource = {
  title: "Turismo municipal · Igreja Matriz",
  url: "https://turismo.santaisabel.sp.gov.br/igreja-matriz-de-santa-isabel/",
};
const attractionsSource = {
  title: "Turismo municipal · Atrativos turísticos",
  url: "https://turismo.santaisabel.sp.gov.br/pontos-turisticos/atrativos-turisticos",
};

// Editorial content is independent of map geometry; keys are the local landmark IDs.
export const PLACE_CONTENT: Record<string, PlaceContent> = {
  "500577714": {
    title: "Igreja Matriz de Santa Isabel",
    subtitle: "Fé, memória e uma vista do centro",
    history:
      "A matriz faz parte da paisagem histórica de Santa Isabel. Em uma área elevada do centro, a igreja se destaca pela escadaria e pelos sinos. O portal municipal também registra a encenação da Paixão de Cristo na Praça 1812, junto à escadaria.",
    highlights: [
      "Observe a fachada e a escadaria a partir da praça.",
      "Explore a relação entre a igreja e o relevo do centro.",
    ],
    location: "Rua Diogo Batista Nunes, 61 · Centro",
    visit:
      "É um templo em atividade. Consulte a paróquia antes da visita e respeite as celebrações.",
    note: "As fontes municipais consultadas divergem sobre a cronologia da igreja; por isso, não atribuímos uma data exata à construção atual.",
    sources: [
      churchSource,
      {
        title: "Prefeitura · Plano Diretor de 2016, p. 191",
        url: "https://site.santaisabel.sp.gov.br/wp-content/uploads/2024/07/06-Lei-Compl.-184-2016-Plano-Diretor-Lei-Complementar-106-2.pdf#page=191",
      },
      {
        title: "Câmara Municipal · Plano de Turismo de 2024, p. 57",
        url: "https://camarasantaisabel.sp.gov.br/wp-content/uploads/2024/12/Autografo-54.pdf#page=57",
      },
    ],
  },
  "14313619247": {
    title: "Prefeitura Municipal",
    subtitle: "A vida pública no centro da cidade",
    history:
      "O Paço Municipal integra o cotidiano administrativo de Santa Isabel. A Prefeitura registra ações públicas na Praça Fernando Lopes, em frente à sede, mostrando a ligação desse espaço com a vida cívica da cidade.",
    highlights: [
      "Observe a fachada do paço representada na maquete.",
      "Inclua o entorno da sede em um passeio pelo centro.",
    ],
    location: "Centro de Santa Isabel · entorno da Praça Fernando Lopes",
    visit:
      "O prédio tem função administrativa. Consulte o portal municipal para informações sobre atendimento e acesso.",
    note: "Não foi confirmada uma data de inauguração do edifício. A posição do modelo é uma associação aproximada da base cartográfica.",
    sources: [
      {
        title: "Prefeitura · Ação na Praça Fernando Lopes",
        url: "https://santaisabel.sp.gov.br/noticias/geral/transito-de-santa-isabel-realiza-segunda-acao-da-campanha-volte-para-quem-te-espera-para-motociclistas",
      },
    ],
  },
  "473075771": {
    title: "Praça da Bandeira",
    subtitle: "Um encontro com a cultura local",
    history:
      "Listada entre os atrativos do portal municipal de turismo, a Praça da Bandeira está ligada ao patrimônio religioso do centro, junto à Igreja Nossa Senhora do Rosário. O portal também identifica um quiosque de artesanato na praça.",
    highlights: [
      "Conheça o entorno da Igreja do Rosário.",
      "Procure o artesanato local e confira a programação cultural antes de ir.",
    ],
    location: "Praça da Bandeira · Centro",
    visit:
      "Sugestão de passeio pelo espaço público e seu entorno. A programação e a abertura dos estabelecimentos devem ser consultadas diretamente.",
    sources: [
      attractionsSource,
      {
        title: "Turismo municipal · Igrejas",
        url: "https://turismo.santaisabel.sp.gov.br/pontos-turisticos/turismo-religioso/igrejas",
      },
      {
        title: "Turismo municipal · Quiosque do artesão",
        url: "https://turismo.santaisabel.sp.gov.br/servicos-turisticos/artesanato-local/artesanato/quiosque-do-artesao",
      },
    ],
  },
  "545063012": {
    title: "Praça dos Expedicionários",
    subtitle: "Uma parada no passeio pelo centro",
    history:
      "A praça está identificada na base OpenStreetMap usada nesta maquete. O portal municipal de turismo também utiliza seu nome como referência de endereço no centro.",
    highlights: [
      "Explore as ruas e os espaços abertos ao redor da praça.",
      "Compare sua posição no centro com a da prefeitura e das outras praças.",
    ],
    location: "Praça dos Expedicionários · Centro",
    visit:
      "Sugestão de parada no percurso pelo centro. Não há informação de estrutura turística ou acessibilidade confirmada nesta ficha.",
    note: "A origem do nome, a data de criação e eventuais monumentos ainda precisam de confirmação documental.",
    sources: [
      {
        title: "OpenStreetMap · Identificação da praça",
        url: "https://www.openstreetmap.org/way/545063012",
      },
      {
        title: "Turismo municipal · Referências de atendimento",
        url: "https://turismo.santaisabel.sp.gov.br/servicos-essenciais/atendimento",
      },
    ],
  },
  "555495858": {
    title: "Praça da Matriz",
    subtitle: "A paisagem ao redor da igreja",
    history:
      "Na base cartográfica desta maquete, o espaço próximo à matriz aparece como Praça da Matriz. Sua posição permite explorar a relação entre a igreja, a escadaria e as ruas do centro.",
    highlights: [
      "Observe o conjunto da igreja e da praça na maquete.",
      "Gire a câmera para perceber a diferença de nível entre as ruas.",
    ],
    location: "Entorno da Igreja Matriz · Centro",
    visit:
      "Sugestão de passeio pelo entorno da matriz. Consulte as condições locais de acesso às escadarias.",
    note: "O turismo municipal cita a Praça 1812 junto à escadaria. A equivalência exata com a área chamada Praça da Matriz no mapa ainda não foi confirmada.",
    sources: [
      {
        title: "OpenStreetMap · Área identificada no mapa",
        url: "https://www.openstreetmap.org/way/555495858",
      },
      churchSource,
    ],
  },
};

export const MODEL_PLACE_IDS = {
  matriz: "500577714",
  prefeitura: "14313619247",
};
