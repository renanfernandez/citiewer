# Santa Isabel em miniatura

Visualizador do centro de Santa Isabel com React, TypeScript, MapLibre GL JS e Three.js. Usa os dados já baixados em `research/santa-isabel`, sem chaves de API ou serviços de mapas em tempo de execução.

## Publicar no Cloudflare Workers

O arquivo `wrangler.jsonc` configura o Worker `citiewer` para servir a pasta `dist` como uma aplicação de página única. O Vite inclui os arquivos de `public`, com os dados e o relevo, nessa pasta.

Na conexão do repositório pelo painel Cloudflare, use:

- Project name: `citiewer` (igual ao nome em `wrangler.jsonc`).
- Build command: `npm run build`.
- Deploy command: `npx wrangler deploy`.
- Preview command: `npx wrangler preview`.
- Root directory: raiz do repositório, onde está `package.json`.

Envie essa configuração ao repositório antes de iniciar o deploy. O build é executado no Cloudflare; adicionar esses arquivos não publica o projeto.

Referência: [Cloudflare Workers para sites estáticos e SPA](https://developers.cloudflare.com/workers/static-assets/migration-guides/vercel-to-workers/static-site/).

## Comércios e serviços nas construções

O botão no cabeçalho abre a busca por nome, sem distinção de acentos ou maiúsculas, e os filtros de categoria. Os resultados e os destaques no mapa usam os mesmos filtros. A camada também pode ser desligada em "Sua perspectiva". Os resultados são apresentados em grupos de 40, com opção de carregar mais.

Os cliques são nas próprias construções. Prédios com cadastros associados recebem um contorno verde no telhado; a seleção recebe um contorno dourado. Se houver vários locais associados ao mesmo prédio, o painel lista os candidatos. Os marcos históricos mantêm suas próprias fichas. Construções sem locais associados continuam abrindo as informações da maquete.

Preparação: `npm run prepare:businesses` gera `public/data/businesses.json` a partir do GeoJSON local da Overture, sem consultas externas durante a navegação. `prepare:data` também executa essa etapa. A versão atual contém 903 locais, originados de 904 registros; uma duplicata de mesmo nome normalizado e endereço, a até 25 m, foi consolidada, preservando contatos e IDs de origem. Os nomes, telefones, sites, redes sociais, e-mails e atribuições disponíveis aparecem nas fichas.

A associação usa posição e endereço, em `src/city/businessBuildings.ts` e `src/city/businessAddresses.ts`. A preparação preserva rua/número em texto livre, município, estado, país e CEP em `addressParts`. Abreviações como `Av.`, `R.` e `Cel.`, acentos, partículas e datas como `7 de Setembro` são normalizadas. Nomes parciais ou apenas parecidos não são aceitos; aliases só vêm dos próprios dados OSM. Uma rua e uma avenida com mesmo nome permanecem distintas.

O nome precisa identificar uma única via do recorte. O ponto deve estar a até 40 m dela, sem ficar mais de 18 m além da distância à via mais próxima. A construção precisa estar a até 20 m da via informada e não ter outra via mais próxima por uma diferença maior que 10 m. Mantém-se a busca geométrica restrita a 8 m e a separação mínima de 3 m entre candidatos vizinhos. Uma associação por proximidade não pode atravessar uma rua nem usar endereço sem número. Um ponto dentro de um prédio com endereço incompatível fica sem vínculo, sem ser desviado para um vizinho.

Municípios/estados/países divergentes, ruas desconhecidas ou ambíguas, coordenadas coincidentes (seis casas decimais) usadas por endereços diferentes e construções ambíguas são bloqueados. Quando a construção tem endereço OSM, divergências de rua, número e CEP conhecido também impedem o vínculo. O número nunca é estimado por sequência de lojas ou interpolação da rua. Os quatro contornos com endereço OSM são enriquecidos pela referência de origem (`record_id`), sem associação arbitrária a um prédio vizinho.

Na base atual, 376 cadastros têm posição e rua compatíveis com 252 construções (203 dentro do contorno e 173 por proximidade), contra 632 na regra exclusivamente geométrica. Os 527 sem vínculo continuam na busca; o painel informa o motivo da suspensão e abre sem reposicionar a câmera na coordenada duvidosa. Nenhum dos vínculos atuais confirma o número de porta contra o endereço da construção. Essa checagem reduz associações sem suporte, mas não comprova ocupação ou atividade atual; esquinas, acessos, endereços ausentes, erros de posição e contornos aproximados ainda exigem verificação. Alturas e fachadas continuam ilustrativas.

Componentes: `BusinessExplorer`, `BusinessDetails` e `DetailsPanel` (compartilhado com as fichas históricas). O catálogo é carregado separadamente pelo hook `useBusinesses`; falha no catálogo não impede o mapa de abrir. Filtrar não recria a cena Three.js. Os contornos comerciais são desenhados no mesmo sistema de coordenadas e elevações das construções, sem recalcular iluminação ou sombras.

Validação: `npm run test:businesses` e `npm run typecheck`. Os testes verificam preparação reproduzível, busca, URLs, deduplicação, associações ambíguas, polígonos com buracos, multipolígonos, destaque de construções, normalização de endereços, números e complementos, cidades divergentes, ruas incompatíveis, travessia de vias, números/CEPs conflitantes e regressão do cadastro de pousada sem rua antes vinculado ao centro.

## Conteúdo histórico e turístico

Os cinco locais do centro têm fichas ao clicar na lista, nos marcadores do mapa ou nos modelos da matriz e prefeitura. O painel permite alternar o local, consultar fontes externas e fechar com Escape. Em telas pequenas, a ficha ocupa a parte inferior e a câmera enquadra o local acima dela.

O conteúdo editorial fica em `src/city/placeContent.ts`, indexado pelos IDs de `public/data/landmarks.json`. O componente reutilizável está em `src/components/PlaceDetails.tsx`. As referências municipais estão vinculadas em cada ficha. Datas de construção divergentes, a história ainda não confirmada da Praça dos Expedicionários e a equivalência entre Praça da Matriz e Praça 1812 são indicadas explicitamente. Os textos não confirmam horários, acessibilidade ou acesso ao interior dos prédios.

## Desenvolvimento local

```powershell
npm install
npm run dev
```

Abra o endereço informado pelo Vite. Para verificar os tipos: `npm run typecheck`. Para regenerar os arquivos públicos a partir das extrações: `npm run prepare:data` (Python 3).

O relevo já está incluído nos arquivos locais. Para atualizar ou reproduzir a extração: `npm run prepare:terrain` (Python 3 com Pillow e acesso à internet). O script reutiliza os PNGs existentes. Testes do terreno: `npm run test:terrain` (Node.js 24).

## A primeira maquete

- 3.549 construções a partir dos contornos Overture, com alturas determinísticas de 1–3 pavimentos e tratamento próprio para construções religiosas e industriais.
- Telhados gerados sobre os contornos, com orientação pelas arestas dos prédios.
- Igreja Matriz e Prefeitura com modelos próprios baseados em referências fotográficas, integrados ao relevo e substituindo os dois volumes genéricos.
- Atalhos dos dois prédios enquadram suas fachadas; relógio, vitrais, rosácea, marquises, faixa de identificação, rampa, mastros e escadaria ajudam a reconhecer os lugares.
- Ruas, caminhos, praças, áreas de mata e cursos d'água do OpenStreetMap.
- Ruas, calçadas, meios-fios, rios e sinalização usam polígonos com larguras fixas em metros, mantendo a proporção com os prédios ao dar zoom.
- Relevo real Terrain Tiles / Mapzen, sem exagero vertical, com altitudes aproximadas de 641 a 714 m no recorte central.
- Prédios com telhados horizontais e bases adaptadas às encostas; árvores e veículos posicionados pela mesma elevação usada pelo mapa.
- Árvores reutilizadas por instanciamento, com afastamento aproximado de construções e ruas.
- Veículos ilustrativos seguindo os traçados das ruas; não representam tráfego real.
- Luz da manhã e fim de tarde, sombras, vistas aérea e inclinada, seleção de construções e navegação por cinco pontos de interesse.
- Materiais foscos de reboco, argila e pedra, reflexos discretos em vidro e metal, telhas e granulação procedurais sem texturas externas.
- Paletas coordenadas entre a luz 3D, terreno, asfalto, calçadas, água e vegetação. Os horários representam uma direção de arte, não uma simulação solar astronômica.
- Copas com três volumes, variação de proporções e cores e sombreamento das folhas para reforçar a aparência de miniatura.
- Controles de visibilidade, layout para dispositivos móveis, tratamento de falhas de carregamento e respeito à preferência de movimento reduzido no trânsito inicial.
- Navegação com zoom centrado de sensibilidade reduzida, cliques de zoom acumulados, rotação animada em passos de 15° e orientação pelo menor percurso angular.
- A rotação por arraste mantém a inclinação; as vistas 3D/aérea controlam o pitch. Os atalhos usam uma transição contínua, sem arco de afastamento intermediário, e respeitam movimento reduzido.

## Estrutura

- `scripts/prepare_data.py`: normaliza os arquivos geográficos e atribui alturas estimadas reproduzíveis.
- `scripts/prepare_surfaces.mjs`: transforma os eixos em superfícies de largura fixa e gera as faixas de sinalização. Turf é usado apenas nesta preparação, sem entrar no código do navegador.
- `scripts/prepare_terrain.py`: obtém quatro tiles Terrarium e prepara o mosaico binário de elevação.
- `src/city/terrain.ts`: leitura e interpolação da elevação, compartilhadas pelos objetos 3D.
- `src/city/appearance.ts`: paletas, iluminação de manhã/fim de tarde e qualidade das sombras com cobertura fixa.
- `src/city/navigation.ts`: controle compartilhado de transições, alvos de zoom/rotação, limites e preferências de movimento.
- `src/city/materials.ts`: materiais PBR com rugosidade e textura procedural; `mapAppearance.ts` aplica a mesma direção visual às camadas MapLibre.
- `src/city/camera.ts`: separação das matrizes de câmera para preservar o alinhamento e permitir reflexos corretos.
- `src/city/shadows.ts`: filtragem PCF estável para sombras suaves sem pontilhado nas bordas.
- `src/city/landmarks/registry.ts`: associação dos marcos aos contornos por nome e proximidade, orientação e enquadramento das fachadas.
- `src/city/landmarks/modelBuilder.ts`: primitivas reutilizáveis e agrupamento das geometrias por material.
- `src/city/landmarks/models.ts`: arquitetura da matriz, prefeitura e escadaria.
- `src/city/CityMap.tsx`: integração MapLibre, camadas geográficas, seleção e câmera.
- `src/city/surfaceLayers.ts`: superfícies físicas do mapa, sem expressões de largura em função do zoom; fonte com simplificação desativada.
- `src/city/miniatureLayer.ts`: camada Three.js com construções agrupadas, telhados e instâncias de árvores e carros.
- `src/App.tsx`: interface React e estado das preferências.
- `public/data`: arquivos estáticos consumidos pelo visualizador.

Os corpos e telhados são agrupados em malhas, evitando uma chamada de desenho por prédio. A câmera e o contexto WebGL são compartilhados com MapLibre. A integração libera geometrias, materiais e renderer ao desmontar.

## Limitações e fontes

Alturas dos prédios, telhados, cores, larguras de ruas, vegetação e veículos são ilustrações. O terreno usa um modelo regional real, não um levantamento topográfico local. As amostras dos tiles têm espaçamento de aproximadamente 18 m neste recorte; isso não é uma garantia de precisão horizontal ou vertical. A geometria foi extraída de bases abertas, sem validação cadastral ou em campo. Os modelos da matriz e da prefeitura são interpretações arquitetônicas aproximadas das fotografias, não reconstruções métricas ou fotogrametria. Bandeiras e emblema são simplificados.

As fotografias foram consultadas como referência; nenhuma imagem de terceiros é incorporada como textura. O letreiro é gerado localmente. A igreja mantém a orientação para a praça; a escadaria principal segue a way OSM 473062506 e o relevo. A prefeitura é associada ao contorno mais próximo do ponto OSM, não a um índice da lista. A resolução atual é validada pelos testes. A posição do paço permanece uma associação aproximada da base cartográfica.

As geometrias são agrupadas por material. Luzes e sombras ficam ancoradas à cidade, com cobertura fixa, sem trocar o enquadramento ou a resolução ao terminar um movimento da câmera. O mapa de sombras é de até 4096² em desktop e 2048² em telas compactas, respeitando o limite da GPU; sua resolução é escolhida ao montar a cena. As sombras são recalculadas ao alterar iluminação ou visibilidade. Os carros não projetam sombras, evitando recalcular o mapa inteiro a cada quadro. A filtragem PCF usa amostras estáveis e não adiciona passos de pós-processamento.

A luz combina sol direcional, céu hemisférico e preenchimento suave. Materiais Three.js usam ACES Filmic e exposição coordenada; as cores MapLibre são ajustadas pelos mesmos presets. As sombras do terreno seguem a direção da luz 3D. A granulação e as linhas de telhas desaparecem gradualmente à distância para reduzir aliasing. O grão das ruas e áreas verdes é aplicado em camadas de baixa opacidade.

Validação visual e de materiais: `npm run test:appearance`, além de `npm run typecheck`, `npm run test:terrain` e `npm run test:landmarks`.

Estabilidade da escala: `npm run test:surfaces`. Para regenerar apenas as faixas físicas: `npm run prepare:surfaces`; `prepare:data` também executa essa preparação. Os contornos e larguras são ilustrativos, mas não mudam com a câmera. O antigo uso de `line-width` em pixels fazia a proporção variar ao atingir o último limite da expressão de zoom; as superfícies agora são geometria geográfica estática.

Navegação: `npm run test:navigation`. A roda e o gesto de pinça usam o centro como âncora, não o cursor. A inércia de deslocamento é moderada; a rotação não encaixa automaticamente no norte. Os botões de rotação e bússola usam o mesmo controlador dos atalhos. Os alvos de cliques rápidos são acumulados e descartados quando o usuário inicia um gesto ou a transição termina. A elevação é atualizada durante a transição, sem adiar uma correção de altura para o fim. Fontes geográficas preservam os detalhes e tiles pendentes durante o zoom. A malha do terreno continua sendo gerenciada pelo MapLibre; não se trata de eliminar todo custo ou atualização de LOD da biblioteca.

Para validar os modelos: `npm run test:landmarks`. As referências e decisões estão em `research/santa-isabel/landmark-references.md`.

O terreno MapLibre usa os PNGs Terrarium locais, com fontes separadas para a malha 3D e o sombreado. O Three.js usa as mesmas amostras decodificadas, com interpolação bilinear sem deslocamento de meio pixel, seguindo a convenção do MapLibre. Telhados usam a maior elevação amostrada no contorno; as paredes descem até o solo. Veículos acompanham a altitude e a inclinação local. O plano de sombras foi substituído por uma malha que acompanha a elevação.

O recorte central usa 1,5 km², mas os quatro tiles cobrem uma margem maior para a navegação. PNGs, mosaico float32 little-endian, limites, data de aquisição, fontes e hashes estão em `public/data/terrain`. Os arquivos são servidos localmente; não há chamadas externas de elevação em tempo de execução. A resolução e a idade das fontes originais variam; aumentar o zoom não cria detalhes topográficos novos.

Construções: Overture release 2026-12-16.0, com Google Open Buildings, Microsoft ML Buildings e OpenStreetMap. Contexto e locais: © OpenStreetMap contributors / ODbL. Créditos também estão disponíveis na interface. As fontes tipográficas são opcionais e carregadas do Google Fonts; o aplicativo usa fontes locais como alternativa.

Elevação: Terrain Tiles / Mapzen, disponibilizado no AWS Registry of Open Data; fontes globais SRTM e GMTED2010, cortesia do USGS. Aquisição registrada no manifesto `terrain.json`. Não há exagero vertical (escala 1:1).

- https://www.openstreetmap.org/copyright
- https://docs.overturemaps.org/attribution/
- https://registry.opendata.aws/terrain-tiles/
- https://github.com/tilezen/joerd/blob/master/docs/attribution.md

Detalhes da extração e cobertura em `research/santa-isabel/README.md`.
