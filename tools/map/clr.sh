#!/bin/bash
# 난이도 재기: bash tools/map/clr.sh 이름 "san:0 sea:0:2.1 city:2:1.2/.8/.9" [번수]   (맵:OWN[:hp/ease/bhp]). 한꺼번에 3개, 한 번에 3판
T=$1; N=${3:-1}; O=preview/clr; mkdir -p $O; for r in $(seq $N); do for j in $2; do echo $j $r; done; done | xargs -P 3 -L1 bash -c 'IFS=: read k o h <<< "$1"; t=${h//\//_}; MAPK=$k OWN=$o HP=$h ACT="[1,1,1]" node tools/run.mjs tools/map/clear2.mjs --dir=. --size=390x844 --out='$O' > '$O'/'$T'-$k-$t-$2.txt 2>&1' _
