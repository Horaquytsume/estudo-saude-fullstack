# Explorador do Cérebro 3D + 4D

Página estática (HTML, CSS e JavaScript puros, sem build) com:

- **Modelo 3D anatômico** do cérebro e vasos (Sketchfab, via API): girar, ampliar, reiniciar câmera e ligar/desligar camadas.
- **Linha do tempo 4D (3D + tempo)**: batimento cardíaco ajustável (50–140 bpm), fluxo de sangue (artérias vermelhas, veias azuis), ECG ilustrativo e atividade neural por região em 6 cenários (repouso, ver, ouvir e responder, mover a mão, tocar, equilíbrio).
- **Análise por estrutura**: função, irrigação sanguínea e efeito de lesão para lobos frontal, parietal, temporal, occipital, cerebelo e tronco encefálico. Clique no botão ou diretamente no esquema.

## Publicar no GitHub Pages

1. Crie um repositório no GitHub (ex.: `explorador-cerebro`).
2. Envie todo o conteúdo desta pasta para a raiz do repositório (botão **Add file > Upload files**).
3. Vá em **Settings > Pages**.
4. Em **Build and deployment**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)` e clique em **Save**.
5. Aguarde 1–2 minutos. O endereço será `https://SEU-USUARIO.github.io/explorador-cerebro/`.

## Estrutura

```
index.html
css/style.css
js/data.js        textos e geometria das regiões, cenários
js/viewer3d.js    integração com o Sketchfab
js/sim4d.js       animação 4D, ECG, interação
```

## Observações

- O modelo 3D precisa de internet. Se a API do Sketchfab falhar, a página usa o visualizador básico automaticamente.
- O esquema 4D é didático e simplificado: não usa dados reais de um paciente. Não substitui avaliação médica.
- Crédito do modelo: Center for BioMedical Visualization, St. George's University (Sketchfab). Confira a licença na página do modelo antes de uso comercial.
