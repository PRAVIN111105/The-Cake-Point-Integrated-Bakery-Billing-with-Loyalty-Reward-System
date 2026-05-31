import sqlite3
import pandas as pd
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI()

# Enable CORS for frontend communication
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- DYNAMIC FILE PATHS ---
# This ensures the files are created in the same folder where app.py is located
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
EXCEL_FILE = os.path.join(BASE_DIR, "cake_point_history.xlsx")
DB = os.path.join(BASE_DIR, "products.db")

def get_db():
    return sqlite3.connect(DB)

# --- DATABASE INITIALIZATION ---
def create_table():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS products(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        category TEXT,
        weight TEXT,
        price REAL
    )
    """)
    conn.commit()
    conn.close()

create_table()

# --- MODELS ---
class Product(BaseModel):
    name: str
    category: str
    weight: str
    price: float

class Bill(BaseModel):
    receiptNo: str
    date: str
    customerName: str
    customerPhone: str = ""
    total: float
    paymentMode: str

class DeleteRequest(BaseModel):
    receiptNo: str

class RestoreRequest(BaseModel):
    bills: list

# --- PRODUCT ENDPOINTS ---

@app.post("/add-product")
def add_product(product: Product):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
    INSERT INTO products(name,category,weight,price)
    VALUES(?,?,?,?)
    """,(product.name, product.category, product.weight, product.price))
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    return {"status": "success", "id": new_id}

@app.get("/products")
def get_products():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id, name, category, weight, price FROM products")
    rows = cursor.fetchall()
    conn.close()
    products = [{"id": r[0], "name": r[1], "category": r[2], "weight": r[3], "price": r[4]} for r in rows]
    return {"products": products}

@app.put("/update-product/{id}")
def update_product(id: int, product: Product):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
    UPDATE products SET name=?, category=?, weight=?, price=? WHERE id=?
    """, (product.name, product.category, product.weight, product.price, id))
    conn.commit()
    conn.close()
    return {"status": "success"}

@app.delete("/delete-product/{id}")
def delete_product(id: int):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM products WHERE id=?", (id,))
    conn.commit()
    conn.close()
    return {"status": "success"}

# --- BILLING & EXCEL ENDPOINTS ---

@app.post("/save-bill")
async def save_bill(bill: Bill):
    bill_data = bill.dict()
    column_mapping = {
        "receiptNo": "Order ID", "date": "Date", "customerName": "Customer Name",
        "customerPhone": "Phone", "total": "Amount", "paymentMode": "Mode"
    }
    
    # Create the new row
    df_new = pd.DataFrame([bill_data])[list(column_mapping.keys())]
    df_new.rename(columns=column_mapping, inplace=True)

    try:
        if os.path.exists(EXCEL_FILE):
            # Read existing history
            df_existing = pd.read_excel(EXCEL_FILE)
            
            # UPDATED: Place df_new BEFORE df_existing to put newest at the top
            df_combined = pd.concat([df_new, df_existing], ignore_index=True)
            
            df_combined.to_excel(EXCEL_FILE, index=False)
        else:
            df_new.to_excel(EXCEL_FILE, index=False)
        return {"status": "success"}
    except PermissionError:
        return {"status": "error", "message": "Excel is open! Please close it."}
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.post("/delete-bill")
async def delete_bill(req: DeleteRequest):
    if not os.path.exists(EXCEL_FILE):
        return {"status": "error", "message": "Excel file not found"}

    try:
        df = pd.read_excel(EXCEL_FILE)
        target_col = "Order ID" if "Order ID" in df.columns else "receiptNo"
        
        df[target_col] = df[target_col].astype(str)
        df_updated = df[df[target_col] != str(req.receiptNo)]

        if len(df) == len(df_updated):
            return {"status": "error", "message": "ID not found in Excel"}

        df_updated.to_excel(EXCEL_FILE, index=False)
        return {"status": "success", "message": f"Deleted {req.receiptNo}"}
    except PermissionError:
        return {"status": "error", "message": "Excel is open! Please close it."}
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.post("/delete-all-bills")
async def delete_all_bills():
    if not os.path.exists(EXCEL_FILE):
        return {"status": "error", "message": "Excel file not found"}
    try:
        df = pd.read_excel(EXCEL_FILE)
        df_empty = pd.DataFrame(columns=df.columns)
        df_empty.to_excel(EXCEL_FILE, index=False)
        return {"status": "success", "message": "All bills deleted"}
    except PermissionError:
        return {"status": "error", "message": "Excel is open! Please close it."}
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.post("/restore-bills")
async def restore_bills(req: RestoreRequest):
    try:
        column_mapping = {
            "receiptNo": "Order ID", "date": "Date", "customerName": "Customer Name",
            "customerPhone": "Phone", "total": "Amount", "paymentMode": "Mode"
        }
        df_restore = pd.DataFrame(req.bills)
        if not df_restore.empty:
            existing_cols = [c for c in column_mapping.keys() if c in df_restore.columns]
            df_restore = df_restore[existing_cols]
            df_restore.rename(columns=column_mapping, inplace=True)
            df_restore.to_excel(EXCEL_FILE, index=False)
            return {"status": "success", "message": "Excel Updated"}
        return {"status": "error", "message": "Backup is empty"}
    except PermissionError:
        return {"status": "error", "message": "Excel is open! Please close it."}
    except Exception as e:
        return {"status": "error", "message": str(e)}   