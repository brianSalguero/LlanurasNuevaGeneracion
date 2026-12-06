"use client";

import { useEffect, useState } from "react";

type Integrante = {
    id: number;
    nombre: string;
    apellido: string;
    rol: string;
    imagen?: string | null;
    fecha_alta: Date;
    inicio_cuotas?: string | null;
};

type Cuota = {
    integrante_id: number;
    mes: number;
    anio: number;
    cuota_perdonada: boolean | null;
};
type MesSeleccionado = {
    mes: number;
    cuota_perdonada: boolean;
};

type EstadoCuota =
    | "pendiente"
    | "pagada"
    | "perdonada";

type Props = {
    open: boolean;
    onClose: () => void;
    integrante: Integrante | null;
    cuotas: Cuota[];
    onGuardar: (
        anio: number,
        meses: MesSeleccionado[]
    ) => Promise<void>;
};

const meses = [
    { id: 1, nombre: "Enero" },
    { id: 2, nombre: "Febrero" },
    { id: 3, nombre: "Marzo" },
    { id: 4, nombre: "Abril" },
    { id: 5, nombre: "Mayo" },
    { id: 6, nombre: "Junio" },
    { id: 7, nombre: "Julio" },
    { id: 8, nombre: "Agosto" },
    { id: 9, nombre: "Septiembre" },
    { id: 10, nombre: "Octubre" },
    { id: 11, nombre: "Noviembre" },
    { id: 12, nombre: "Diciembre" },
];

export default function CuotasModal({
    open,
    onClose,
    integrante,
    cuotas,
    onGuardar,
}: Props) {

    const [seleccionados, setSeleccionados] = useState<MesSeleccionado[]>([]);
    const [guardando, setGuardando] = useState(false);

    const [anioSeleccionado, setAnioSeleccionado] = useState(
        new Date().getFullYear()
    );

    // =========================
    // Fecha de inicio de cuotas
    // =========================

    const fechaInicioCuotas = integrante?.inicio_cuotas
        ? new Date(integrante.inicio_cuotas)
        : integrante
            ? new Date(integrante.fecha_alta)
            : null;

    const anioInicioCuotas = fechaInicioCuotas
        ? fechaInicioCuotas.getFullYear()
        : 0;

    const mesInicioCuotas = fechaInicioCuotas
        ? fechaInicioCuotas.getMonth() + 1
        : 1;


    // =========================
    // Cargar cuotas pagadas y perdonadas
    // =========================

    useEffect(() => {

        if (!integrante) return;

        const cuotasRegistradas = cuotas
            .filter((c) => {

                // Pertenece al integrante
                if (c.integrante_id !== integrante.id) {
                    return false;
                }

                // Pertenece al año seleccionado
                if (c.anio !== anioSeleccionado) {
                    return false;
                }

                /*
                 * Si el año seleccionado es el año
                 * en el que comenzaron sus cuotas,
                 * ignoramos meses anteriores.
                 */
                if (
                    anioSeleccionado === anioInicioCuotas &&
                    c.mes < mesInicioCuotas
                ) {
                    return false;
                }

                /*
                 * Si el año seleccionado es anterior
                 * al inicio de sus cuotas, no hay cuotas.
                 */
                if (anioSeleccionado < anioInicioCuotas) {
                    return false;
                }

                return true;
            })
            .map((c) => ({
                mes: c.mes,
                cuota_perdonada: c.cuota_perdonada === true,
            }));

        setSeleccionados(cuotasRegistradas);

    }, [
        integrante,
        cuotas,
        anioSeleccionado,
        anioInicioCuotas,
        mesInicioCuotas,
    ]);


    if (!open || !integrante) return null;

    const obtenerEstadoMes = (mes: number): EstadoCuota => {

        const cuota = seleccionados.find(
            (c) => c.mes === mes
        );

        if (!cuota) {
            return "pendiente";
        }

        return cuota.cuota_perdonada
            ? "perdonada"
            : "pagada";
    };

    // =========================
    // Cambiar estado de un mes
    // =========================

    const toggleMes = (mes: number) => {

        // Evitar cambios mientras se está guardando
        if (guardando) return;

        // No permitir meses anteriores al inicio de cuotas
        const mesDeshabilitado =
            anioSeleccionado < anioInicioCuotas ||
            (
                anioSeleccionado === anioInicioCuotas &&
                mes < mesInicioCuotas
            );

        if (mesDeshabilitado) return;

        setSeleccionados((prev) => {

            const cuota = prev.find(
                (c) => c.mes === mes
            );

            // PENDIENTE -> PAGADA
            if (!cuota) {

                return [
                    ...prev,
                    {
                        mes,
                        cuota_perdonada: false,
                    },
                ];

            }

            // PAGADA -> PERDONADA
            if (!cuota.cuota_perdonada) {

                return prev.map((c) =>
                    c.mes === mes
                        ? {
                            ...c,
                            cuota_perdonada: true,
                        }
                        : c
                );

            }

            // PERDONADA -> PENDIENTE
            return prev.filter(
                (c) => c.mes !== mes
            );

        });

    };

    // Número de cuotas realmente pagadas
    const totalPagadas = seleccionados.filter(
        (c) => !c.cuota_perdonada
    ).length;

    // Número de cuotas perdonadas
    const totalPerdonadas = seleccionados.filter(
        (c) => c.cuota_perdonada
    ).length;

    // Dinero realmente abonado
    const totalAbonado = totalPagadas * 5;

    // Importe que se ha perdonado
    const totalPerdonado = totalPerdonadas * 5;

    // =========================
    // Guardar
    // =========================

    const guardar = async () => {

        if (guardando) return;

        setGuardando(true);

        try {

            await onGuardar(
                anioSeleccionado,
                seleccionados
            );

            onClose();

        } catch (error) {

            console.error(
                "Error guardando las cuotas:",
                error
            );

        } finally {

            setGuardando(false);

        }
    };


    // =========================
    // Años disponibles
    // =========================

    const fechaAlta = new Date(
        integrante.fecha_alta
    );

    const anioAlta = fechaAlta.getFullYear();

    const anioActual = new Date().getFullYear();

    const anios: number[] = [];

    for (
        let a = anioAlta;
        a <= anioActual + 2;
        a++
    ) {
        anios.push(a);
    }


    // =========================
    // Render
    // =========================

    return (
        <div className="fixed inset-0 z-[9999] bg-black/60 flex items-center justify-center p-4">

            <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 shadow-2xl">

                {/* ================= HEADER ================= */}

                <div className="flex justify-between items-center p-6 border-b border-slate-200 dark:border-slate-800">

                    <div className="flex items-center gap-4">

                        {integrante.imagen ? (

                            <img
                                src={integrante.imagen}
                                alt={integrante.nombre}
                                className="w-16 h-16 rounded-full object-cover"
                            />

                        ) : (

                            <div className="w-16 h-16 rounded-full bg-slate-300 flex items-center justify-center font-bold text-2xl">
                                {integrante.nombre[0]}
                            </div>

                        )}

                        <div>

                            <h2 className="text-2xl font-bold text-slate-800 dark:text-white">
                                {integrante.nombre}{" "}
                                {integrante.apellido}
                            </h2>

                            <p className="text-slate-500">
                                {integrante.rol}
                            </p>

                        </div>

                    </div>

                    <button
                        disabled={guardando}
                        onClick={onClose}
                        className="text-3xl leading-none text-slate-500 hover:text-red-500 transition"
                    >
                        ×
                    </button>

                </div>


                {/* ================= CONTENIDO ================= */}

                <div className="p-6">

                    {/* Año + total */}

                    <div className="flex justify-between mb-6">

                        <div>

                            <p className="text-sm text-slate-500 mb-2">
                                Año
                            </p>

                            <select
                                disabled={guardando}
                                value={anioSeleccionado}
                                onChange={(e) =>
                                    setAnioSeleccionado(
                                        Number(e.target.value)
                                    )
                                }
                                className="
                                    rounded-xl
                                    border
                                    border-slate-300
                                    dark:border-slate-700
                                    bg-white
                                    dark:bg-slate-800
                                    px-4
                                    py-2
                                    font-semibold
                                "
                            >

                                {anios.map((anio) => (

                                    <option
                                        key={anio}
                                        value={anio}
                                    >
                                        {anio}
                                    </option>

                                ))}

                            </select>

                        </div>


                        <div className="flex flex-col sm:flex-row gap-3 sm:gap-6 text-right">

                            <div>

                                <p className="text-sm text-slate-500">
                                    Total abonado
                                </p>

                                <p className="text-2xl font-bold text-green-600">
                                    {totalAbonado.toFixed(2)} €
                                </p>

                            </div>

                            <div>

                                <p className="text-sm text-slate-500">
                                    Total perdonado
                                </p>

                                <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                                    {totalPerdonado.toFixed(2)} €
                                </p>

                            </div>

                        </div>

                    </div>


                    {/* ================= MESES ================= */}

                    <div className="grid grid-cols-3 md:grid-cols-4 gap-3 md:gap-4">

                        {meses.map((mes) => {

                            const deshabilitado =
                                anioSeleccionado < anioInicioCuotas ||
                                (
                                    anioSeleccionado === anioInicioCuotas &&
                                    mes.id < mesInicioCuotas
                                );

                            const estado = obtenerEstadoMes(mes.id);

                            const estilos =
                                deshabilitado
                                    ? `
                    bg-slate-200
                    dark:bg-slate-800
                    text-slate-400
                    border-transparent
                    cursor-not-allowed
                `
                                    : estado === "pagada"
                                        ? `
                        bg-green-500
                        border-green-500
                        text-white
                    `
                                        : estado === "perdonada"
                                            ? `
                            bg-blue-500
                            border-blue-500
                            text-white
                        `
                                            : `
                            bg-white
                            dark:bg-slate-900
                            border-slate-300
                            dark:border-slate-700
                            text-slate-700
                            dark:text-white
                            hover:border-amber-500
                        `;

                            const textoEstado =
                                deshabilitado
                                    ? "No corresponde"
                                    : estado === "pagada"
                                        ? "Pagada"
                                        : estado === "perdonada"
                                            ? "Perdonada"
                                            : "Pendiente";

                            return (

                                <button
                                    key={mes.id}
                                    type="button"
                                    disabled={deshabilitado || guardando}
                                    onClick={() => toggleMes(mes.id)}
                                    className={`
                    h-20
                    rounded-2xl
                    font-semibold
                    transition
                    border-2
                    flex
                    flex-col
                    items-center
                    justify-center
                    gap-1
                    disabled:cursor-not-allowed
                    ${estilos}
                `}
                                >

                                    <span className="text-sm md:text-base">
                                        {mes.nombre}
                                    </span>

                                    <span className="text-[10px] md:text-xs opacity-80">
                                        {textoEstado}
                                    </span>

                                </button>

                            );

                        })}

                    </div>

                    {/* Leyenda de estados */}
                    <div className="flex flex-wrap justify-center gap-4 mt-5 text-xs">

                        <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full bg-green-500" />
                            <span>Pagada</span>
                        </div>

                        <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full bg-blue-500" />
                            <span>Perdonada</span>
                        </div>

                        <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full border border-slate-400" />
                            <span>Pendiente</span>
                        </div>

                        <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full bg-slate-300 dark:bg-slate-700" />
                            <span>No corresponde</span>
                        </div>

                    </div>

                    <p className="mt-4 text-xs text-center text-slate-500">
                        Pulsa sobre un mes para cambiar su estado:
                        pendiente, pagada o perdonada.
                    </p>

                    {/* ================= INFORMACIÓN ================= */}

                    {anioSeleccionado === anioInicioCuotas && (

                        <p className="mt-5 text-sm text-slate-500">

                            Las cuotas comienzan en{" "}
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                                {meses[mesInicioCuotas - 1]?.nombre}
                            </span>
                            .

                        </p>

                    )}

                </div>


                {/* ================= FOOTER ================= */}

                <div className="flex justify-end gap-4 border-t border-slate-200 dark:border-slate-800 p-6">

                    <button
                        disabled={guardando}
                        onClick={onClose}
                        className="px-6 py-3 rounded-xl bg-slate-200 dark:bg-slate-800"
                    >
                        Cancelar
                    </button>

                    <button
                        onClick={guardar}
                        disabled={guardando}
                        className="
                            px-6
                            py-3
                            rounded-xl
                            bg-amber-500
                            hover:bg-amber-600
                            text-white
                            font-bold
                            disabled:opacity-50
                        "
                    >
                        {guardando
                            ? "Guardando..."
                            : "Guardar cambios"}
                    </button>

                </div>

            </div>

        </div>
    );
}