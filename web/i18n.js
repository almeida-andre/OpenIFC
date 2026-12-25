// Interface texts. The code holds the English text; this list has the Portuguese one. {0} is filled in by t().
const PT = {
  "Yes": "Sim", "No": "Não", "value": "valor", "values": "valores", "No level": "Sem pavimento", " (type)": " (tipo)",
  // window and start screen
  "Open": "Abrir", "Open IFC  Ctrl+O": "Abrir IFC  Ctrl+O", "Search name, class or GUID": "Buscar nome, classe ou GUID", "Light or dark theme  T": "Tema claro ou escuro  T", "Switch to Portuguese  L": "Mudar para inglês  L", "Minimize": "Minimizar", "Maximize": "Maximizar", "Close": "Fechar",
  "Drop an IFC here": "Arraste um IFC para cá", "or ": "ou ", "choose a file": "escolha um arquivo", ". Several models can be open together.": ". Vários modelos podem ficar abertos juntos.", "Recent": "Recentes", "IFC reading and 3D with libraries by ": "Leitura de IFC e 3D com as bibliotecas da ",
  "3D model": "Modelo 3D", "Structure": "Estrutura", "Model structure": "Estrutura do modelo", "Collapse": "Recolher", "Color by property": "Colorir por propriedade", "Properties": "Propriedades", "Orientation": "Orientação", "Tools": "Ferramentas",
  // opening
  "Opening": "Abrindo", "Reading the properties": "Lendo as propriedades", "Reading the geometry": "Lendo a geometria", "Building the model": "Montando o modelo", "{0}: only .ifc files can be opened.": "{0}: só abro arquivos .ifc.", "{0} opened, but no element in it has geometry.": "{0}: o arquivo abriu, mas não tem nenhum elemento com geometria.",
  "{0} is kilometers away from the first file (different coordinates). The two were joined at their origins.": "{0} está a quilômetros do primeiro arquivo (coordenadas diferentes). Juntei os dois pela origem.", "Could not open {0}. {1}": "Não consegui abrir {0}. {1}", "File not found: {0}": "Não encontrei o arquivo {0}.", "This is not a text IFC file (.ifc).": "Este arquivo não é um IFC em texto (.ifc).", "The conversion stopped.": "A conversão parou.",
  "Close this model": "Fechar este modelo", "{0} models": "{0} modelos", "See and close the models": "Ver e fechar os modelos",
  // tree, properties, colors
  "Level": "Pavimento", "Class": "Classe", "Model": "Modelo", "Type": "Tipo", "Show": "Mostrar", "Hide": "Ocultar", "Nothing found for “{0}”.": "Nada encontrado para “{0}”.", "Plan cut at 1.20 m": "Corte em planta a 1,20 m", "{0} elements": "{0} elementos", "{0} classes": "{0} classes", "Clear selection  Esc": "Limpar seleção  Esc",
  "Width X": "Largura X", "Width Y": "Largura Y", "Height": "Altura", "Geometry": "Geometria", "Selection": "Seleção", "Elements": "Elementos", "By class": "Por classe", "Copy value": "Copiar valor", "Copied": "Copiado", "Color by {0}": "Colorir por {0}", "Isolate  I": "Isolar  I", "Hide  H": "Ocultar  H", "Zoom to it  F": "Enquadrar  F",
  "No value": "Sem valor", "{0} other values": "Outros {0} valores", "Color by": "Colorir por", "Remove the colors  P": "Tirar as cores  P", "No property with that name.": "Nenhuma propriedade com esse nome.", "Search property": "Buscar propriedade",
  // section and measuring
  "Elevation": "Cota", "Cut position": "Posição do corte", "Flip side": "Inverter lado", "Remove cut  C": "Remover corte  C", "vertex": "vértice", "edge": "aresta", "face": "face", "Click the second point  ·  Esc cancels": "Clique no segundo ponto  ·  Esc cancela", "Click the first point": "Clique no primeiro ponto", "Del removes the last measurement": "Del apaga a última medida",
  // dock, readout, cube
  "Shaded with edges": "Sombreado com arestas", "Shaded": "Sombreado", "X-ray": "Raio X", "Select  V": "Selecionar  V", "Measure  M": "Medir  M", "Cut  C": "Corte  C", "Color by class or property  P": "Colorir por classe ou propriedade  P", "Isolate selection  I": "Isolar seleção  I", "Hide selection  H": "Ocultar seleção  H", "Show all  A": "Mostrar tudo  A",
  "Zoom to selection  F": "Enquadrar seleção  F", "Zoom to all  F": "Enquadrar tudo  F", "Orthographic  O": "Ortogonal  O", "Perspective  O": "Perspectiva  O", "of {0} elements": "de {0} elementos", "{0} hidden": "{0} ocultos", "1 hidden": "1 oculto", "{0} selected": "{0} selecionados", "1 selected": "1 selecionado",
  "TOP": "TOPO", "BOTTOM": "BASE", "FRONT": "FRENTE", "BACK": "FUNDOS", "RIGHT": "DIR", "LEFT": "ESQ",
};

export let lang = "en", locale = "en-US";
export function setLang(l) { lang = l === "pt" ? "pt" : "en"; locale = lang === "pt" ? "pt-BR" : "en-US"; }
export const t = (text, ...values) => (lang === "pt" ? PT[text] ?? text : text).replace(/\{(\d)\}/g, (_, i) => values[i]);
export const texts = Object.keys(PT); // for tests
