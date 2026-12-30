import os
import sys

# Cloud Run's slim python313 image omits system libsqlite3.so.0;
# alias bundled pysqlite3 when present so SQLAlchemy's SQLite dialect works seamlessly.
try:
    import pysqlite3  # type: ignore

    sys.modules["sqlite3"] = pysqlite3
except ImportError:
    pass

import uvicorn

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    uvicorn.run("app.main:app", host="0.0.0.0", port=port)
