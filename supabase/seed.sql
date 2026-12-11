-- Seed awal MVP SINTAS: Komoditas pilot (Tomat & Cabai) beserta rubrik grading Gemini dan harga acuan Semarang.

INSERT INTO public.commodities (
  slug,
  name,
  default_floor_cost_per_kg,
  default_delivery_per_kg,
  shelf_life_hours,
  grading_rubric,
  is_active
)
VALUES
  (
    'tomat',
    'Tomat',
    4800,
    1200,
    '{"A": 36, "B": 18, "C": 8, "D": 2}'::jsonb,
    '{
      "version": "v1.0",
      "criteriaByGrade": {
        "A": "Kulit kencang dan mengkilap, warna merah-oranye merata, ukuran seragam, tanpa memar, retak, atau bercak busuk.",
        "B": "Layak konsumsi manusia namun ukuran tidak seragam, kulit sedikit kusam atau terdapat memar/goresan ringan kurang dari 15% permukaan, tidak berjamur.",
        "C": "Terlalu matang/lembek, retak terbuka, atau kerusakan fisik berat lebih dari 25% sehingga tidak layak konsumsi manusia namun masih cocok untuk pakan ternak atau maggot.",
        "D": "Busuk basah, berlendir, berjamur, atau bau menyengat yang tampak jelas; hanya untuk kompos atau pupuk cair."
      },
      "rejectionHints": [
        "Tolak jika foto buram, terlalu gelap, atau tomat tidak terlihat jelas.",
        "Tolak jika objek pada foto bukan tomat.",
        "Tolak jika tampak seperti memotret layar ponsel/monitor atau foto cetak."
      ]
    }'::jsonb,
    true
  ),
  (
    'cabai',
    'Cabai Merah',
    16500,
    1500,
    '{"A": 48, "B": 24, "C": 10, "D": 2}'::jsonb,
    '{
      "version": "v1.0",
      "criteriaByGrade": {
        "A": "Buah kencang, warna merah cerah merata, kulit mengkilap, tangkai hijau segar, tidak keriput, dan bebas bercak antraknosa/busuk ujung.",
        "B": "Layak konsumsi manusia dengan sedikit keriput ringan, variasi ukuran atau warna kurang merata, atau tangkai mulai mengering tanpa busuk.",
        "C": "Keriput berat, layu parah, patah/hancur sebagian, atau bercak kering luas sehingga tidak layak dapur namun masih dapat dialokasikan non-pangan.",
        "D": "Busuk basah, berjamur putih/hitam, atau menghitam lembek; hanya cocok untuk kompos."
      },
      "rejectionHints": [
        "Tolak jika foto buram, terlalu gelap, atau cabai tidak terlihat jelas.",
        "Tolak jika objek pada foto bukan cabai.",
        "Tolak jika tampak seperti memotret layar ponsel/monitor atau foto cetak."
      ]
    }'::jsonb,
    true
  )
ON CONFLICT (slug) DO UPDATE
SET
  name = EXCLUDED.name,
  default_floor_cost_per_kg = EXCLUDED.default_floor_cost_per_kg,
  default_delivery_per_kg = EXCLUDED.default_delivery_per_kg,
  shelf_life_hours = EXCLUDED.shelf_life_hours,
  grading_rubric = EXCLUDED.grading_rubric,
  is_active = EXCLUDED.is_active;

INSERT INTO public.reference_prices (commodity_id, regency, price_per_kg, supply_factor, effective_date)
SELECT c.id, v.regency, v.price_per_kg, v.supply_factor, CURRENT_DATE
FROM public.commodities c
INNER JOIN (
  VALUES
    ('tomat', 'Kota Semarang', 7980, 1.00::numeric),
    ('tomat', 'Kab. Semarang', 7600, 1.00::numeric),
    ('cabai', 'Kota Semarang', 27800, 1.00::numeric),
    ('cabai', 'Kab. Semarang', 26500, 1.00::numeric)
) AS v(slug, regency, price_per_kg, supply_factor)
  ON v.slug = c.slug
ON CONFLICT (commodity_id, regency, effective_date) DO UPDATE
SET
  price_per_kg = EXCLUDED.price_per_kg,
  supply_factor = EXCLUDED.supply_factor;
