import HeroPaint from "@/components/HeroPaint";
import Recorrido from "@/components/Recorrido";

// la portada y la ciudad: bajando se cruza Nueva York; cada capítulo se abre al llegar a su sitio
export default function Home() {
  return (
    <>
      <HeroPaint />
      <Recorrido />
    </>
  );
}
