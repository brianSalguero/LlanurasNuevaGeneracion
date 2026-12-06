import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

const nombresMeses = [
  "",
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];


// =========================
// COMPROBAR INTEGRANTE ACTIVO
// =========================

async function obtenerIntegranteActivo(integranteId: number) {
  const { data, error } = await supabase
    .from("integrantes")
    .select("nombre, apellido, obsoleto")
    .eq("id", integranteId)
    .maybeSingle();

  if (error) throw error;

  if (!data || data.obsoleto !== false) {
    return null;
  }

  return data;
}

export async function POST(req: NextRequest) {
  try {
    const {
      integrante_id,
      mes,
      anio,
      responsable_id,
      cuota_perdonada = false,
    } = await req.json();

    // =========================
    // VALIDAR DATOS
    // =========================

    if (
      !integrante_id ||
      !mes ||
      !anio ||
      !responsable_id ||
      typeof cuota_perdonada !== "boolean"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Faltan datos o son incorrectos.",
        },
        { status: 400 }
      );
    }

    // =========================
    // COMPROBAR INTEGRANTE ACTIVO
    // =========================

    const integrante = await obtenerIntegranteActivo(
      integrante_id
    );

    if (!integrante) {
      return NextResponse.json(
        {
          success: false,
          message: "El integrante no existe o está dado de baja.",
        },
        { status: 403 }
      );
    }

    // =========================
    // REGISTRAR CUOTA
    // =========================

    const { error: cuotaError } = await supabase
      .from("cuotas")
      .insert({
        integrante_id,
        mes,
        anio,
        cuota_perdonada,
      });

    if (cuotaError) {
      console.error("ERROR CUOTA:", cuotaError);
      throw cuotaError;
    }

    // Las cuotas perdonadas no generan ingresos
    if (cuota_perdonada === true) {
      return NextResponse.json({
        success: true,
      });
    }

    // =========================
    // REGISTRAR MOVIMIENTO
    // =========================

    const movimiento = await supabase
      .from("movimientos")
      .insert({
        tipo: "cuota",
        categoria: "Cuotas",
        concepto: `Cuota ${nombresMeses[mes]} ${anio} - ${integrante.nombre} ${integrante.apellido}`,
        importe: 5,
        responsable_id,
        fecha: new Date().toISOString(),
      });

    if (movimiento.error) {
      console.error("ERROR MOVIMIENTO:", movimiento.error);
      throw movimiento.error;
    }

    return NextResponse.json({
      success: true,
    });

  } catch (error) {
    console.error("ERROR POST CUOTA:", error);

    return NextResponse.json(
      {
        success: false,
        message: "No se ha podido registrar la cuota.",
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  const { data, error } = await supabase
    .from("cuotas")
    .select("*");

  if (error) {
    return NextResponse.json(
      {
        success: false,
      },
      {
        status: 500,
      }
    );
  }

  return NextResponse.json({
    success: true,
    cuotas: data,
  });
}

export async function PATCH(req: NextRequest) {
  try {
    const {
      integrante_id,
      mes,
      anio,
      responsable_id,
      cuota_perdonada,
    } = await req.json();

    // =========================
    // VALIDAR DATOS
    // =========================

    if (
      !integrante_id ||
      !mes ||
      !anio ||
      !responsable_id ||
      typeof cuota_perdonada !== "boolean"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Faltan datos o son incorrectos.",
        },
        { status: 400 }
      );
    }

    // =========================
    // COMPROBAR INTEGRANTE ACTIVO
    // =========================

    const integrante = await obtenerIntegranteActivo(
      integrante_id
    );

    if (!integrante) {
      return NextResponse.json(
        {
          success: false,
          message: "El integrante no existe o está dado de baja.",
        },
        { status: 403 }
      );
    }

    // =========================
    // OBTENER CUOTA ACTUAL
    // =========================

    const { data: cuota, error: cuotaError } = await supabase
      .from("cuotas")
      .select("id, importe, cuota_perdonada")
      .eq("integrante_id", integrante_id)
      .eq("mes", mes)
      .eq("anio", anio)
      .maybeSingle();

    if (cuotaError) throw cuotaError;

    if (!cuota) {
      return NextResponse.json(
        {
          success: false,
          message: "La cuota no existe.",
        },
        { status: 404 }
      );
    }

    // Estado anterior de la cuota
    const estabaPerdonada =
      cuota.cuota_perdonada === true;

    // Si no cambia el estado, no hacemos nada
    if (estabaPerdonada === cuota_perdonada) {
      return NextResponse.json({
        success: true,
      });
    }

    // =========================
    // MODIFICAR CUOTA
    // =========================

    const { error: actualizarError } = await supabase
      .from("cuotas")
      .update({
        cuota_perdonada,
      })
      .eq("id", cuota.id);

    if (actualizarError) throw actualizarError;

    // =========================
    // CALCULAR MOVIMIENTO
    // =========================

    const importeCuota = Number(cuota.importe ?? 5);

    const importeMovimiento = cuota_perdonada
      ? -importeCuota
      : importeCuota;

    const concepto = cuota_perdonada
      ? `Cuota perdonada ${nombresMeses[mes]} ${anio} - ${integrante.nombre} ${integrante.apellido}`
      : `Cuota abonada ${nombresMeses[mes]} ${anio} - ${integrante.nombre} ${integrante.apellido}`;

    // =========================
    // REGISTRAR MOVIMIENTO
    // =========================

    const { error: movimientoError } = await supabase
      .from("movimientos")
      .insert({
        tipo: "cuota",
        categoria: "Cuotas",
        concepto,
        importe: importeMovimiento,
        responsable_id,
        fecha: new Date().toISOString(),
      });

    if (movimientoError) throw movimientoError;

    return NextResponse.json({
      success: true,
    });

  } catch (error) {
    console.error("ERROR PATCH CUOTA:", error);

    return NextResponse.json(
      {
        success: false,
        message: "No se ha podido modificar la cuota.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const {
      integrante_id,
      mes,
      anio,
      responsable_id,
    } = await req.json();

    if (!integrante_id || !mes || !anio || !responsable_id) {
      return NextResponse.json(
        {
          success: false,
          message: "Faltan datos.",
        },
        { status: 400 }
      );
    }

    // =========================
    // COMPROBAR INTEGRANTE ACTIVO
    // =========================

    const integrante = await obtenerIntegranteActivo(
      integrante_id
    );

    if (!integrante) {
      return NextResponse.json(
        {
          success: false,
          message: "El integrante no existe o está dado de baja.",
        },
        { status: 403 }
      );
    }

    // =========================
    // OBTENER CUOTA ANTES DE BORRAR
    // =========================

    const { data: cuota, error: cuotaError } = await supabase
      .from("cuotas")
      .select("id, importe, cuota_perdonada")
      .eq("integrante_id", integrante_id)
      .eq("mes", mes)
      .eq("anio", anio)
      .maybeSingle();

    if (cuotaError) throw cuotaError;

    // Si no existe, no hay nada que eliminar
    if (!cuota) {
      return NextResponse.json({
        success: true,
      });
    }

    const estabaPerdonada =
      cuota.cuota_perdonada === true;
      
    // =========================
    // ELIMINAR CUOTA
    // =========================

    const { error } = await supabase
      .from("cuotas")
      .delete()
      .eq("id", cuota.id);

    if (error) throw error;

    // Si estaba perdonada, no hay dinero que devolver
    if (estabaPerdonada) {
      return NextResponse.json({
        success: true,
      });
    }

    // =========================
    // REGISTRAR MOVIMIENTO NEGATIVO
    // =========================

    const importeCuota = Number(cuota.importe ?? 5);

    const { error: movimientoError } = await supabase
      .from("movimientos")
      .insert({
        tipo: "cuota",
        categoria: "Cuotas",
        concepto: `-${importeCuota}€ Cuota ${nombresMeses[mes]} ${anio} - ${integrante.nombre} ${integrante.apellido}`,
        importe: -importeCuota,
        responsable_id,
        fecha: new Date().toISOString(),
      });

    if (movimientoError) throw movimientoError;

    return NextResponse.json({
      success: true,
    });

  } catch (error) {
    console.error(error);

    return NextResponse.json(
      {
        success: false,
        message: "Error interno.",
      },
      { status: 500 }
    );
  }
}