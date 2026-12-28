# Cobertura do centro de Santa Isabel para maquete 3D

Consulta realizada em 28/12/2026. Overture: release 2026-12-16.0.

Recorte retangular: oeste -46.233, sul -23.325, leste -46.221, norte -23.314. Área aproximada: 1,5 km². Não representa o limite oficial do bairro Centro. Feições que cruzam as bordas podem continuar fora do retângulo.

## Resultado

Há dados suficientes para iniciar uma maquete estilizada com alturas estimadas. O OpenStreetMap sozinho tem cobertura muito pequena de contornos de construções nesse recorte. A Overture oferece cobertura visualmente extensa, sem garantir completude ou precisão cadastral.

| Dado | OpenStreetMap | Overture |
|---|---:|---:|
| Contornos de construções | 8 | 3.549 |
| Construções com altura ou pavimentos informados | 0 | 0 |
| Vias | 199 ways highway, incluindo caminhos e escadas | 336 segmentos do subtipo road |
| Locais | 33 amenity e 9 shop | 904 place |
| Parques/praças | 6 leisure=park | Não consultados neste tema |

Ways e segmentos não são ruas únicas: as bases dividem o traçado de formas diferentes. Os locais usam classificações diferentes e não são diretamente comparáveis. Os 904 locais da Overture precisam de seleção, verificação e eventual deduplicação; nem todos representam estabelecimentos atuais. OSM inclui mais 3 pontos com building, que não fornecem contorno de construção.

Origens dos contornos Overture: Google Open Buildings 3.103; Microsoft ML Buildings 438; OpenStreetMap 8. A fonte já incorpora as 8 construções do OSM: não somar as bases sem deduplicação.

Locais encontrados no OSM incluem Prefeitura Municipal, Paróquia Santa Isabel, Praça da Igreja Matriz, Praça da Bandeira e Praça dos Expedicionários. Presença no cadastro não valida posição ou atualização em campo.

## Dados ausentes e trabalho necessário

- Alturas e pavimentos reais: ausentes nas construções extraídas. Usar valores estimados e ajustes específicos nos marcos locais.
- Telhados, fachadas e modelos detalhados: os contornos não fornecem essa reconstrução; criar regras visuais e modelos para locais importantes.
- Largura de vias: nenhuma das 199 ways highway tem width; estimar por classe quando necessário.
- Relevo: os temas consultados não fornecem um modelo de elevação. Adquirir e avaliar um DEM separado para reproduzir os morros.
- Precisão: não houve confronto com ortofoto recente nem levantamento de campo; não é possível afirmar percentual de completude.

Recomendação: contornos Overture + ruas, água e praças OSM + alturas/telhados estilizados + modelos próprios dos pontos de referência. Preparar os dados antes da publicação e consumi-los como arquivos estáticos no visualizador.

## Arquivos e reprodução

- `santa-isabel-osm.osm`: resposta XML da API oficial OSM.
- `santa-isabel-overture-*.geojson`: extrações dos temas building, place e segment.
- `*.state`: release, recorte e horário usados pelo cliente Overture.
- `summary.json`: contagens reproduzíveis.
- `coverage.svg` e `coverage.png`: comparação no mesmo recorte; ruas e áreas verdes vêm do OSM em ambos os painéis.
- `analyze.py`: executar com Python para recalcular contagens e gerar o SVG.

OSM: https://api.openstreetmap.org/api/0.6/map?bbox=-46.233,-23.325,-46.221,-23.314

Overture, repetir para `building`, `place` e `segment`:

```powershell
uvx overturemaps download --bbox=-46.233,-23.325,-46.221,-23.314 -f geojson --type=building -o santa-isabel-overture-buildings.geojson
```

Sem fixar a release, uma consulta futura pode trazer dados diferentes.

Referências: https://docs.overturemaps.org/getting-data/overturemaps-py/ e https://docs.overturemaps.org/guides/buildings/.

Atribuição: © OpenStreetMap contributors / ODbL; Overture Maps, incluindo Google Open Buildings e Microsoft ML Buildings. Preservar fontes e consultar os requisitos de licença e atribuição ao distribuir os dados: https://docs.overturemaps.org/attribution/.
