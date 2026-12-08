import HeroPaint from "@/components/HeroPaint";
import Escena from "@/components/Escena";
import Barrio from "@/components/Barrio";
import Fotos from "@/components/Fotos";
import DobleVida from "@/components/DobleVida";
import Trajes from "@/components/Trajes";
import Tienda from "@/components/Tienda";
import Cierre from "@/components/Cierre";
import { CAMA_PLANOS, COLGADOR_PLANOS, EDIFICIO, ESCRITORIO, MOCHILA_PLANOS } from "@/content/datos";

const NOCHE = "#0b0d12";

export default function Home() {
  return (
    <>
      <HeroPaint />
      <Escena id="edificio" capitulo="edificio" planos={EDIFICIO} colorSalida={NOCHE} etiqueta="Mi edificio y mi ventana" />
      <Barrio />
      <Escena id="escritorio" capitulo="escritorio" planos={ESCRITORIO} colorSalida={NOCHE} etiqueta="Mi escritorio" />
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
