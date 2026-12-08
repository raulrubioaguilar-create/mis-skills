import HeroPaint from "@/components/HeroPaint";
import Recorrido from "@/components/Recorrido";

// la portada y el juego de la ciudad; cada capítulo se abre al llegar a su zona
export default function Home() {
  return (
    <>
      <HeroPaint />
      <Recorrido />
    </>
  );
}
