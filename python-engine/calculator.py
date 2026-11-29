"""Calculadora didática de vazão; não substitui prescrição nem validação clínica."""

import json
import math
import sys

def positive_number(data, key):
    value = data.get(key)
    if isinstance(value, bool):
        raise ValueError(f"'{key}' precisa ser um número maior que zero.")
    try:
        number = float(value)
    except (TypeError, ValueError):
        raise ValueError(f"'{key}' precisa ser um número maior que zero.")
    if not math.isfinite(number) or number <= 0:
        raise ValueError(f"'{key}' precisa ser um número finito maior que zero.")
    return number

def calculate_infusion(data):
    if not isinstance(data, dict):
        raise ValueError("O corpo da requisição precisa ser um objeto JSON.")

    dose = positive_number(data, "dose")          # mcg/kg/min
    weight = positive_number(data, "weight")      # kg
    drug_mg = positive_number(data, "drug_mg")    # mg no volume total
    volume_ml = positive_number(data, "volume_ml")  # mL

    concentration_mcg_ml = (drug_mg * 1000) / volume_ml
    if not math.isfinite(concentration_mcg_ml) or concentration_mcg_ml <= 0:
        raise ValueError("Concentração fora dos limites numéricos suportados.")

    infusion_rate_ml_h = (dose * weight * 60) / concentration_mcg_ml
    if not math.isfinite(infusion_rate_ml_h) or infusion_rate_ml_h <= 0:
        raise ValueError("Vazão fora dos limites numéricos suportados.")

    rounded_rate = round(infusion_rate_ml_h, 2)
    rounded_conc = round(concentration_mcg_ml, 2)

    if rounded_rate <= 0 or rounded_conc <= 0:
        raise ValueError("Resultado abaixo da precisão mínima exibível (0,01).")

    return {
        "status": "success",
        "infusion_rate_ml_h": rounded_rate,
        "concentration_mcg_ml": rounded_conc,
        "units": {"dose": "mcg/kg/min", "weight": "kg", "drug": "mg", "volume": "mL"},
    }

if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stdin, "reconfigure"):
        sys.stdin.reconfigure(encoding="utf-8")

    try:
        raw = sys.stdin.read()
        if not raw.strip():
            raise ValueError("O corpo da requisição está vazio.")
        result = calculate_infusion(json.loads(raw))
    except (json.JSONDecodeError, ValueError) as exc:
        result = {"status": "error", "message": str(exc)}
    except Exception:
        result = {"status": "error", "message": "Não foi possível realizar o cálculo."}

    print(json.dumps(result, ensure_ascii=False))
