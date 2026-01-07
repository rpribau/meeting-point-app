"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { Key, CheckCircle2, XCircle, Loader2, ExternalLink } from "lucide-react"

type ApiKeySetupProps = {
  onApiKeyValidated: (apiKey: string) => void
}

export function ApiKeySetup({ onApiKeyValidated }: ApiKeySetupProps) {
  const [apiKey, setApiKey] = useState("")
  const [isValidating, setIsValidating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showInstructions, setShowInstructions] = useState(false)

  const validateApiKey = async () => {
    if (!apiKey.trim()) {
      setError("Por favor, ingresa una API Key")
      return
    }

    setIsValidating(true)
    setError(null)

    try {
      // Test the API key with a simple geocoding request
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=Madrid,Spain&key=${apiKey}`,
      )

      const data = await response.json()

      if (data.status === "REQUEST_DENIED" || data.error_message) {
        setError(data.error_message || "API Key inválida. Verifica que sea correcta y tenga los permisos necesarios.")
        setIsValidating(false)
        return
      }

      if (data.status === "OK") {
        // API Key is valid
        onApiKeyValidated(apiKey)
      } else {
        setError("No se pudo validar la API Key. Intenta de nuevo.")
      }
    } catch (err) {
      setError("Error al validar la API Key. Verifica tu conexión a internet.")
    } finally {
      setIsValidating(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl p-6 lg:p-8 shadow-xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
            <Key className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Configuración Inicial</h1>
            <p className="text-sm text-muted-foreground">Necesitas una API Key de Google Maps</p>
          </div>
        </div>

        <div className="space-y-6">
          <div>
            <label className="text-sm font-medium text-foreground mb-2 block">Ingresa tu Google Maps API Key</label>
            <div className="flex gap-2">
              <Input
                type="password"
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value)
                  setError(null)
                }}
                placeholder="AIzaSy..."
                className="flex-1"
                onKeyDown={(e) => e.key === "Enter" && validateApiKey()}
                disabled={isValidating}
              />
              <Button onClick={validateApiKey} disabled={isValidating || !apiKey.trim()}>
                {isValidating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Validando...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Validar
                  </>
                )}
              </Button>
            </div>
            {error && (
              <div className="mt-2 p-3 bg-destructive/10 border border-destructive/20 rounded-lg flex items-start gap-2">
                <XCircle className="w-4 h-4 text-destructive mt-0.5 flex-shrink-0" />
                <p className="text-sm text-destructive">{error}</p>
              </div>
            )}
            <p className="text-xs text-muted-foreground mt-2">
              Tu API Key no se guarda. Deberás ingresarla cada vez que uses la aplicación.
            </p>
          </div>

          <div className="border-t pt-6">
            <Button
              variant="outline"
              onClick={() => setShowInstructions(!showInstructions)}
              className="w-full justify-between"
            >
              <span>¿Cómo obtengo una API Key?</span>
              <span className="text-xs">{showInstructions ? "▼" : "▶"}</span>
            </Button>

            {showInstructions && (
              <div className="mt-4 space-y-4 text-sm text-foreground">
                <div className="bg-muted/50 p-4 rounded-lg space-y-3">
                  <h3 className="font-semibold flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs">
                      1
                    </span>
                    Crea un proyecto en Google Cloud
                  </h3>
                  <p className="text-muted-foreground ml-8">
                    Ve a{" "}
                    <a
                      href="https://console.cloud.google.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline inline-flex items-center gap-1"
                    >
                      Google Cloud Console
                      <ExternalLink className="w-3 h-3" />
                    </a>{" "}
                    y crea un nuevo proyecto o selecciona uno existente.
                  </p>
                </div>

                <div className="bg-muted/50 p-4 rounded-lg space-y-3">
                  <h3 className="font-semibold flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs">
                      2
                    </span>
                    Habilita las APIs necesarias
                  </h3>
                  <p className="text-muted-foreground ml-8">En "APIs y Servicios" → "Biblioteca", busca y habilita:</p>
                  <ul className="list-disc list-inside text-muted-foreground ml-8 space-y-1">
                    <li>Maps JavaScript API</li>
                    <li>Places API</li>
                    <li>Geocoding API</li>
                    <li>Distance Matrix API</li>
                  </ul>
                </div>

                <div className="bg-muted/50 p-4 rounded-lg space-y-3">
                  <h3 className="font-semibold flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs">
                      3
                    </span>
                    Crea una API Key
                  </h3>
                  <p className="text-muted-foreground ml-8">
                    Ve a "Credenciales" → "Crear credenciales" → "Clave de API". Copia la clave generada.
                  </p>
                </div>

                <div className="bg-muted/50 p-4 rounded-lg space-y-3">
                  <h3 className="font-semibold flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs">
                      4
                    </span>
                    Configura restricciones (Recomendado)
                  </h3>
                  <p className="text-muted-foreground ml-8">
                    Para mayor seguridad, en "Restricciones de aplicación" elige "Referentes HTTP" y agrega tu dominio.
                    En "Restricciones de API" selecciona solo las 4 APIs mencionadas arriba.
                  </p>
                </div>

                <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 p-4 rounded-lg">
                  <p className="text-sm text-blue-900 dark:text-blue-100">
                    <strong>Importante:</strong> Google Maps ofrece $200 USD de crédito gratis al mes. Para uso personal
                    entre amigos, es muy probable que no excedas este límite.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  )
}
