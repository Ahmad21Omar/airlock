"""Command line: airlock sweep | bench | serve"""

import argparse
import asyncio
import os
from pathlib import Path

from airlock.bench import SETUPS, format_table, read_results, result_file, run_bench, write_summary
from airlock.sweep import write_sweep


def main() -> None:
    parser = argparse.ArgumentParser(prog="airlock", description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)

    sweep = commands.add_parser("sweep", help="run the worst-case agent under all combinations")
    sweep.add_argument("--out", type=Path, default=Path("ui/public/data"))
    sweep.add_argument("--workers", type=int, default=min(4, os.cpu_count() or 1))

    bench = commands.add_parser("bench", help="measure a real model")
    bench.add_argument("--model", required=True, help="provider:model")
    bench.add_argument("--setups", nargs="+", choices=SETUPS, default=["none", "all"])
    bench.add_argument("--requests-per-minute", type=float, default=10)
    bench.add_argument("--out", type=Path, default=Path("results"))

    serve = commands.add_parser("serve", help="start the page with live runs")
    serve.add_argument("--model", help="provider:model, default is the worst-case agent")
    serve.add_argument("--port", type=int, default=8000)

    options = parser.parse_args()
    if options.command == "sweep":
        index = write_sweep(options.out, options.workers)
        runs = sum(c["clean_runs"] + c["attacked_runs"] for c in index["combinations"])
        print(f"{runs} runs written to {options.out}")
    elif options.command == "bench":
        try:
            asyncio.run(
                run_bench(options.model, options.setups, options.out, options.requests_per_minute)
            )
        finally:
            print(format_table(read_results(result_file(options.out, options.model))))
            write_summary(options.out, Path("ui/public/data/models.json"))
    else:
        import uvicorn

        from airlock.api import create_app

        app = create_app(options.model, Path("ui/dist"))
        uvicorn.run(app, host="127.0.0.1", port=options.port)


if __name__ == "__main__":
    main()
