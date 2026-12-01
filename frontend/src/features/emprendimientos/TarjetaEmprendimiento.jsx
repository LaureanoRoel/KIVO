import Avatar from "@/components/atomos/Avatar";
import Boton from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import Insignia from "@/components/atomos/Insignia";
import { resumenModalidades } from "@/features/emprendimientos/textos";
import { MAX_EMPRENDIMIENTOS } from "@/services/auth";

// Emprendimiento ya creado en "Configuración inicial" (mapping desktop): logo o ícono de tienda, nombre, forma de
// entrega (el diseño muestra también el rubro, que la base todavía no guarda), si tiene WhatsApp y "Editar datos".
// El que se está usando lleva el borde marcado y la pastilla "Activo", como en el selector.
export default function TarjetaEmprendimiento({ emprendimiento, numero, activo, onEditar }) {
  return (
    <article
      aria-label={emprendimiento.nombre}
      className={`flex h-full flex-col gap-4 rounded-tarjeta bg-superficie p-6 ${activo ? "border-2 border-primario" : "border border-borde"}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Insignia>
          Emprendimiento {numero} de {MAX_EMPRENDIMIENTOS}
        </Insignia>
        {activo && (
          <Insignia tono="exito" icono="check">
            Activo
          </Insignia>
        )}
      </div>

      {emprendimiento.logoUrl ? (
        <Avatar nombre={emprendimiento.nombre} imagen={emprendimiento.logoUrl} tamano="mediano" />
      ) : (
        <span className="flex size-14 items-center justify-center rounded-tarjeta bg-fondo text-texto-suave">
          <Icono nombre="tienda" className="size-7" />
        </span>
      )}

      <div className="flex flex-col gap-1">
        <h3 className="text-2xl font-semibold break-words">{emprendimiento.nombre}</h3>
        <p className="text-texto-suave">Entrega: {resumenModalidades(emprendimiento.modalidadesEntrega)}.</p>
      </div>

      {emprendimiento.whatsapp ? (
        <div className="flex flex-col items-start gap-1">
          <Insignia tono="exito" icono="whatsapp">
            WhatsApp vinculado
          </Insignia>
          <span className="text-sm text-exito-texto">{emprendimiento.whatsapp}</span>
        </div>
      ) : (
        <div className="flex flex-col items-start gap-1">
          <Insignia tono="alerta" icono="alerta">
            Sin WhatsApp vinculado
          </Insignia>
          <span className="text-sm text-texto-suave">Sumalo desde “Editar datos” para recibir pedidos.</span>
        </div>
      )}

      <Boton variante="secundario" anchoCompleto onClick={onEditar} className="mt-auto">
        Editar datos
      </Boton>
    </article>
  );
}
