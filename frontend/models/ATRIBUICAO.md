# BodyParts3D — modelos 3D

BodyParts3D, © The Database Center for Life Science licensed under CC Attribution-Share Alike 2.1 Japan (CC BY-SA 2.1 JP).

- Fonte original: https://lifesciencedb.jp/bp3d/
- Licença: https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en
- Referência do conjunto 3.0 utilizado: https://github.com/Kevin-Mattheus-Moerman/BodyParts3D
- Publicação: Mitsuhashi et al., 2009, https://doi.org/10.1093/nar/gkn613

Alterações: as malhas STL foram simplificadas, a malha corporal foi processada com quantização e simplificação, as cores foram adicionadas no visualizador e as geometrias foram rotacionadas e escaladas em tempo de execução. O contorno corporal apresenta artefatos decorrentes da simplificação. Os modelos são masculinos e podem não exibir estruturas completas. Malhas e derivados mantêm a licença CC BY-SA 2.1 Japão; o código do aplicativo não substitui a licença original das malhas.

## Malhas do atlas de órgãos

O atlas usa onze malhas identificadas por seus IDs FMA, agrupadas em seis tipos de órgão: parede do coração (FMA7274); lobos superior, médio e inferior do pulmão direito e lobos superior e inferior do pulmão esquerdo (FMA7333, FMA7383, FMA7337, FMA7370 e FMA7371, respectivamente); fígado (FMA7197); estômago (FMA7148); pâncreas (FMA7198); rim direito (FMA7204); e rim esquerdo (FMA7205). Os IDs identificam as estruturas modeladas no conjunto; a simplificação não permite inferir estruturas internas que não estão representadas.

A nomenclatura dos lobos e dos rins segue os IDs do Foundational Model of Anatomy (FMA). Os nomes e funções apresentados na interface são descrições didáticas; este atlas não é completo nem validado para uso clínico. Não foram incluídas malhas adicionais além dos arquivos já distribuídos neste projeto.

## Malha óssea opcional do NIH 3D

“Human Skeleton”, autoria atribuída a My Segmenter, NIH 3D, entrada [3DPX-016838](https://3d.nih.gov/entries/3DPX-016838), licenciada sob [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/). O arquivo `Skeleton_NIH3D.glb` foi baixado da entrada oficial e mantido sem alterações; o visualizador aplica transformação de orientação, escala, cálculo de normais e material em tempo de execução. Atribuição: My Segmenter, “Human Skeleton”, NIH 3D 3DPX-016838, CC BY 4.0.

O GLB oficial tem cerca de 9,2 MiB e contém uma única malha; não é segmentado por osso. Por isso, é carregado apenas quando solicitado na página `atlas-ossos-detalhado.html` e não substitui o atlas esquemático nem oferece seleção/rótulo individual de ossos.
