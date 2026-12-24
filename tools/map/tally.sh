#!/bin/bash
# bash tools/map/tally.sh 이름 : 맵·HP마다 깬 횟수와 막힌 구간, 보스 시간
cd preview/clr; for f in $(ls $1-*.txt | sed 's/-[0-9]*\.txt$//' | sort -u); do echo "$f $(cat $f-*.txt | grep -c '적극 클리어')/$(cat $f-*.txt | grep -c ' 적극 ')  실패:$(cat $f-*.txt | grep -o '실패 w[0-9]*' | cut -c8- | tr '\n' ' ') 시간(분):$(cat $f-*.txt | grep 클리어 | grep -o '[0-9.]*m ' | tr -d '\n') 놓친판:$(cat $f-*.txt | grep -c '놓침[1-9]')"; done
