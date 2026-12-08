import HeroPaint from "@/components/HeroPaint";
import Escena from "@/components/Escena";
import Ciudad from "@/components/Ciudad";
import Fotos from "@/components/Fotos";
import DobleVida from "@/components/DobleVida";
import Trajes from "@/components/Trajes";
import Tienda from "@/components/Tienda";
import Cierre from "@/components/Cierre";
import { CAMA_PLANOS, COLGADOR_PLANOS, EDIFICIO, ESCRITORIO, MOCHILA_PLANOS } from "@/content/datos";

const NOCHE = "#0b0d12";
const ATARDECER = "#1b1830"; // el cielo con el que empieza la ciudad
const CUARTO = "#232523"; // su cuarto a oscuras, al entrar por la ventana

export default function Home() {
  return (
    <>
      <HeroPaint />
      <Escena id="edificio" capitulo="edificio" planos={EDIFICIO} colorSalida={ATARDECER} etiqueta="Mi edificio y mi ventana" />
      <Ciudad desde={ATARDECER} hasta={CUARTO} />
      <Escena id="escritorio" capitulo="escritorio" planos={ESCRITORIO} colorEntrada={CUARTO} colorSalida={NOCHE} etiqueta="Mi escritorio" />
      <Fotos />
      <Escena id="cama" capitulo="cama" planos={CAMA_PLANOS} colorSalida={NOCHE} etiqueta="Mi cama" />
      <DobleVida />
      <Escena id="mochila" capitulo="mochila" planos={MOCHILA_PLANOS} colorSalida="#f1ece3" etiqueta="La mochila" />
      <Trajes />
      <Escena id="colgador" capitulo="colgador" planos={COLGADOR_PLANOS} colorSalida="#f1ece3" etiqueta="El colgador" />
      <Tienda />
      <Cierre />
    </>
  );
}
