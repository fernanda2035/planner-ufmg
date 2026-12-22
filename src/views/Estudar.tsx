import { Empty } from '../ui';

/** Lugar do cronômetro de estudos (próxima etapa). */
export default function Estudar() {
  return (
    <section className="page-narrow">
      <Empty title="O cronômetro está chegando" mood="sono">
        Aqui você vai cronometrar o estudo por matéria da UFMG, assunto do concurso, idioma ou o que estudar por fora, e ver as horas da semana.
      </Empty>
    </section>
  );
}
