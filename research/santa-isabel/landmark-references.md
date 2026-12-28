# Referências para os modelos de patrimônio

Consultadas em 28/12/2026. Modelos originais feitos com geometrias Three.js, com proporções estimadas e linguagem visual de maquete. As fotografias não são redistribuídas nem usadas como texturas.

## Igreja Matriz de Santa Isabel

Referência visual principal: [portal oficial de turismo de Santa Isabel](https://turismo.santaisabel.sp.gov.br/igreja-matriz-de-santa-isabel/), fotografia frontal e descrição da escadaria. Endereço publicado: Rua Diogo Batista Nunes, 61, Centro.

Elementos observados e interpretados: fachada clara com molduras douradas, uma torre central alta com três aberturas verticais, relógio circular, cruz, rosácea azul, vitrais em arco, frontão triangular, pilastras e escadaria com balaustradas claras. O volume lateral e a cobertura são simplificações arquitetônicas.

Contorno: OSM way 500577714, identificado pelo nome Paróquia Santa Isabel na extração Overture. A fachada é orientada pela aresta voltada para a Praça da Matriz. Escadaria principal: OSM way 473062506, preservando seu traçado e seguindo as altitudes do DEM.

Altura de aproximadamente 33 m até a cruz: hipótese de modelagem para proporções visuais, não medida documental.

## Prefeitura / Paço Municipal

Referência visual: [fotografia de divulgação publicada pelo Portal News em 18/11/2024](https://portalnews.com.br/cidades/2024/11/prefeitura-de-santa-isabel-abre-vagas-de-estagio-em-diferentes-areas). A fotografia mostra a fachada com identificação do Paço Municipal de Santa Isabel.

Elementos observados e interpretados: fachada branca de linhas retas, faixa vermelha horizontal e letreiro, base cinza, marquise superior, entrada envidraçada, rampa e corrimãos, três mastros. Cobertura, fachadas laterais e caixilhos são simplificações. As bandeiras e o emblema são ilustrativos, sem reprodução detalhada de símbolos oficiais.

Identificação cartográfica: ponto OSM 14313619247. O contorno próximo é selecionado pela menor distância às arestas, com limite de 25 m, sem vinculação a um índice de array. Nesta extração, corresponde ao feature id 1347. A associação não substitui verificação em campo.

Altura de cerca de 9 m: estimativa visual do volume frontal, não medição. Não se pretende representar todas as alas ou pavimentos do complexo administrativo.

Referência institucional de endereço: [Secretaria de Governo e Gestão Pública](https://www.santaisabel.sp.gov.br/secretarias/secretaria-de-governo-e-gestao-publica-sggp/secretaria-de-governo-e-gestao-publica), Avenida da República, 530.

## Integração e validação

- Os dois contornos são excluídos da geração genérica e recebem seus modelos específicos, mantendo o total de 3.549 construções.
- O piso usa a maior elevação amostrada no contorno, com embasamento até o solo mais baixo. O terreno permanece em escala vertical 1:1.
- As câmeras são orientadas pelas fachadas. Em aproximações, os rótulos dos modelos são ocultados para não cobrir os detalhes.
- Textura do letreiro gerada localmente por Canvas; geometrias agrupadas por cor e materiais liberados ao desmontar a cena.
- Testes cobrem associação e estabilidade da seleção, orientação, limites e finitude das geometrias e escadaria em terreno inclinado.
