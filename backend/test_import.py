try:
    import langchain
    print(f"langchain version: {langchain.__version__}")
    from langchain.chains import create_retrieval_chain
    print("Import create_retrieval_chain success")
    from langchain_community.document_loaders import PyPDFLoader
    print("Import PyPDFLoader success")
    from langchain_chroma import Chroma
    print("Import Chroma success")
except ImportError as e:
    print(f"Import failed: {e}")
except Exception as e:
    print(f"Error: {e}")
