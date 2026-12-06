import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const session = cookieStore.get("integrante");

    // Comprobar si existe una sesión
    if (!session) {
      return NextResponse.json({
        logged: false,
      });
    }

    // Obtener los datos de la cookie
    const usuarioSesion = JSON.parse(session.value);

    // Comprobar que el integrante sigue activo
    const { data: integrante, error } = await supabase
      .from("integrantes")
      .select(`
        id,
        usuario,
        nombre,
        apellido,
        rol,
        imagen,
        fecha_alta,
        inicio_cuotas
      `)
      .eq("id", usuarioSesion.id)
      .eq("obsoleto", false)
      .maybeSingle();

    if (error) {
      throw error;
    }

    // Si no existe o está dado de baja,
    // eliminamos la cookie de sesión.
    if (!integrante) {
      const response = NextResponse.json({
        logged: false,
      });

      response.cookies.delete("integrante");

      return response;
    }

    // Devolver los datos actualizados de Supabase
    return NextResponse.json({
      logged: true,
      user: integrante,
    });

  } catch (error) {
    console.error("ERROR SESIÓN:", error);

    return NextResponse.json({
      logged: false,
    });
  }
}