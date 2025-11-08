import React, { useState, useEffect } from 'react';
import { initialInventory } from './data';
import type { InventoryItem, Loan, DeletedItemLog } from './types';
import { queryInventory } from './services/geminiService';

import Header from './components/Header';
import InventoryTable from './components/InventoryTable';
import LoanHistory from './components/LoanHistory';
import DeletionHistory from './components/DeletionHistory';
import LoanModal from './components/LoanModal';
import AddItemModal from './components/AddItemModal';
import EditItemModal from './components/EditItemModal';
import Toast from './components/Toast';
import { SearchIcon, LoadingSpinner, PlusIcon, ExclamationCircleIcon } from './components/icons';

// --- Funciones para manejar Local Storage ---

const loadInventoryFromStorage = (): InventoryItem[] => {
    try {
        const storedInventory = localStorage.getItem('inventory');
        if (storedInventory) {
            return JSON.parse(storedInventory);
        }
    } catch (error) {
        console.error("Error al cargar el inventario desde localStorage:", error);
    }
    // Si no hay nada o hay un error, usa el inventario inicial
    return initialInventory;
};

const loadLoansFromStorage = (): Loan[] => {
    try {
        const storedLoans = localStorage.getItem('loans');
        if (storedLoans) {
            // Rehidratar los objetos Date que se convierten en strings en JSON
            return JSON.parse(storedLoans).map((loan: any) => ({
                ...loan,
                loanDate: new Date(loan.loanDate),
                returnDate: loan.returnDate ? new Date(loan.returnDate) : undefined,
            }));
        }
    } catch (error) {
        console.error("Error al cargar los préstamos desde localStorage:", error);
    }
    return [];
};

const loadDeletedItemsFromStorage = (): DeletedItemLog[] => {
    try {
        const storedDeletedItems = localStorage.getItem('deletedItems');
        if (storedDeletedItems) {
            return JSON.parse(storedDeletedItems).map((item: any) => ({
                ...item,
                deletionDate: new Date(item.deletionDate),
            }));
        }
    } catch (error) {
        console.error("Error al cargar los elementos eliminados desde localStorage:", error);
    }
    return [];
};


const ConfirmDeleteModal: React.FC<{
  isOpen: boolean;
  itemName: string;
  onClose: () => void;
  onConfirm: (deletedBy: string) => void;
}> = ({ isOpen, itemName, onClose, onConfirm }) => {
    const [deletedBy, setDeletedBy] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        if (isOpen) {
            setDeletedBy('');
            setError('');
        }
    }, [isOpen]);

    if (!isOpen) {
        return null;
    }

    const handleConfirmClick = () => {
        if (!deletedBy.trim()) {
            setError('Por favor, ingrese el nombre del usuario que realiza la eliminación.');
            return;
        }
        onConfirm(deletedBy);
    };

    return (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black bg-opacity-50 transition-opacity" aria-labelledby="modal-title" role="dialog" aria-modal="true">
          <div className="relative bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-md p-6 m-4 transform transition-all">
            <div className="sm:flex sm:items-start">
              <div className="mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-red-100 dark:bg-red-800 sm:mx-0 sm:h-10 sm:w-10">
                <div className="text-red-600 dark:text-red-400">
                    <ExclamationCircleIcon />
                </div>
              </div>
              <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left w-full">
                <h3 className="text-lg leading-6 font-medium text-gray-900 dark:text-white" id="modal-title">
                  Eliminar Instrumento
                </h3>
                <div className="mt-2">
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    ¿Estás seguro de que quieres eliminar <strong>{itemName}</strong>? Esta acción no se puede deshacer.
                  </p>
                </div>
                <div className="mt-4">
                    <label htmlFor="deletedBy" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Eliminado por
                    </label>
                    <input
                        type="text"
                        id="deletedBy"
                        value={deletedBy}
                        onChange={(e) => setDeletedBy(e.target.value)}
                        className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm text-gray-900 dark:text-white"
                        placeholder="Nombre del usuario"
                    />
                    {error && <p className="text-sm text-red-600 dark:text-red-400 mt-1">{error}</p>}
                </div>
              </div>
            </div>
            <div className="mt-5 sm:mt-4 sm:flex sm:flex-row-reverse">
              <button
                type="button"
                onClick={handleConfirmClick}
                className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-red-600 text-base font-medium text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 sm:ml-3 sm:w-auto sm:text-sm"
              >
                Eliminar
              </button>
              <button
                type="button"
                onClick={onClose}
                className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-500 shadow-sm px-4 py-2 bg-white dark:bg-gray-700 text-base font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:mt-0 sm:w-auto sm:text-sm"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
    );
};


const App: React.FC = () => {
    const [inventory, setInventory] = useState<InventoryItem[]>(loadInventoryFromStorage);
    const [loans, setLoans] = useState<Loan[]>(loadLoansFromStorage);
    const [deletedItems, setDeletedItems] = useState<DeletedItemLog[]>(loadDeletedItemsFromStorage);
    const [loanHistoryExported, setLoanHistoryExported] = useState(false);
    const [deletionHistoryExported, setDeletionHistoryExported] = useState(false);


    // Efecto para guardar el inventario en localStorage cada vez que cambie
    useEffect(() => {
        try {
            localStorage.setItem('inventory', JSON.stringify(inventory));
        } catch (error) {
            console.error("Error al guardar el inventario en localStorage:", error);
        }
    }, [inventory]);

    // Efecto para guardar los préstamos en localStorage cada vez que cambien
    useEffect(() => {
        try {
            localStorage.setItem('loans', JSON.stringify(loans));
        } catch (error) {
            console.error("Error al guardar los préstamos en localStorage:", error);
        }
    }, [loans]);
    
    // Efecto para guardar los elementos eliminados en localStorage
    useEffect(() => {
        try {
            localStorage.setItem('deletedItems', JSON.stringify(deletedItems));
        } catch (error) {
            console.error("Error al guardar los elementos eliminados en localStorage:", error);
        }
    }, [deletedItems]);


    // Loan modal state
    const [isLoanModalOpen, setIsLoanModalOpen] = useState(false);
    const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);

    // Add Item modal state
    const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
    
    // Edit Item modal state
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);

    // Delete Item modal state
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deletingItem, setDeletingItem] = useState<InventoryItem | null>(null);

    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const [searchQuery, setSearchQuery] = useState('');
    const [filteredInventory, setFilteredInventory] = useState<InventoryItem[]>(inventory);
    const [isSearching, setIsSearching] = useState(false);
    
    // Cuando el inventario principal cambia, y no hay una búsqueda activa, mantenemos la lista filtrada sincronizada.
    useEffect(() => {
        if (!searchQuery.trim()) {
            setFilteredInventory(inventory);
        }
    }, [inventory, searchQuery]);

    const handleSearch = async () => {
        if (!searchQuery.trim()) {
            setFilteredInventory(inventory);
            return;
        }
        setIsSearching(true);
        try {
            const matchingIds = await queryInventory(searchQuery, inventory);
            const results = inventory.filter(item => matchingIds.includes(item.id));
            setFilteredInventory(results);
        } catch (error) {
            console.error("Search failed:", error);
            showToast("La búsqueda con IA falló.", "error");
        } finally {
            setIsSearching(false);
        }
    };
    
    const showToast = (message: string, type: 'success' | 'error') => {
        setToast({ message, type });
    };

    const handleOpenLoanModal = (item: InventoryItem) => {
        setSelectedItem(item);
        setIsLoanModalOpen(true);
    };

    const handleCloseLoanModal = () => {
        setIsLoanModalOpen(false);
        setSelectedItem(null);
    };

    const handleOpenAddItemModal = () => {
        setIsAddItemModalOpen(true);
    };

    const handleCloseAddItemModal = () => {
        setIsAddItemModalOpen(false);
    };

    const handleOpenEditModal = (item: InventoryItem) => {
        setEditingItem(item);
        setIsEditModalOpen(true);
    };

    const handleCloseEditModal = () => {
        setIsEditModalOpen(false);
        setEditingItem(null);
    };

    const handleConfirmLoan = (teacherName: string, quantity: number) => {
        if (!selectedItem) return;

        const updateFunction = (prev: InventoryItem[]) => 
            prev.map(item =>
                item.id === selectedItem.id
                    ? { ...item, currentStock: item.currentStock - quantity }
                    : item
            );

        setInventory(updateFunction);
        setFilteredInventory(updateFunction);

        const newLoan: Loan = {
            id: `loan-${Date.now()}`,
            itemId: selectedItem.id,
            itemName: selectedItem.name,
            teacherName,
            quantity,
            loanDate: new Date(),
        };

        setLoans(prevLoans => [newLoan, ...prevLoans]);
        handleCloseLoanModal();
        showToast('¡Préstamo registrado exitosamente!', 'success');
    };
    
    const handleConfirmAddItem = (newItemData: Omit<InventoryItem, 'id' | 'currentStock'>) => {
        const newItem: InventoryItem = {
            ...newItemData,
            id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`, // Create a unique enough ID
            currentStock: newItemData.initialStock,
        };
        
        const addFunction = (prev: InventoryItem[]) => [newItem, ...prev];
        setInventory(addFunction);
        // Si no hay una búsqueda activa, el nuevo ítem aparece inmediatamente.
        if (!searchQuery.trim()) {
            setFilteredInventory(addFunction);
        }

        handleCloseAddItemModal();
        showToast('¡Instrumento agregado exitosamente!', 'success');
    };
    
    const handleConfirmEdit = (updatedItem: InventoryItem) => {
        const updateFunction = (prev: InventoryItem[]) =>
            prev.map(item =>
                item.id === updatedItem.id ? updatedItem : item
            );

        setInventory(updateFunction);
        setFilteredInventory(updateFunction);
        handleCloseEditModal();
        showToast('Instrumento actualizado exitosamente!', 'success');
    };

    const handleReturnItem = (loanId: string) => {
        const loanToReturn = loans.find(loan => loan.id === loanId);
        if (!loanToReturn) return;
        
        const updateFunction = (prev: InventoryItem[]) => 
            prev.map(item =>
                item.id === loanToReturn.itemId
                    ? { ...item, currentStock: item.currentStock + loanToReturn.quantity }
                    : item
            );

        setInventory(updateFunction);
        setFilteredInventory(updateFunction);

        setLoans(prevLoans =>
            prevLoans.map(loan =>
                loan.id === loanId ? { ...loan, returnDate: new Date() } : loan
            )
        );
        setLoanHistoryExported(false);
        showToast('¡Devolución registrada exitosamente!', 'success');
    };

    const handleOpenDeleteModal = (itemId: string) => {
        const itemToDelete = inventory.find(item => item.id === itemId);
        if (!itemToDelete) return;

        const hasActiveLoan = loans.some(loan => loan.itemId === itemId && !loan.returnDate);
        if (hasActiveLoan) {
            showToast("No se puede eliminar un instrumento con préstamos activos.", "error");
            return;
        }

        setDeletingItem(itemToDelete);
        setIsDeleteModalOpen(true);
    };

    const handleCloseDeleteModal = () => {
        setIsDeleteModalOpen(false);
        setDeletingItem(null);
    };

    const handleConfirmDelete = (deletedBy: string) => {
        if (!deletingItem) return;

        // Log the deletion
        const deletedLogEntry: DeletedItemLog = {
            ...deletingItem,
            deletionDate: new Date(),
            deletedBy,
        };
        setDeletedItems(prev => [deletedLogEntry, ...prev]);
        setDeletionHistoryExported(false);

        const deleteFunction = (prev: InventoryItem[]) => prev.filter(item => item.id !== deletingItem.id);
        setInventory(deleteFunction);
        setFilteredInventory(deleteFunction);
        
        showToast('Instrumento eliminado exitosamente.', 'success');
        handleCloseDeleteModal();
    };

    const handleClearReturnedLoans = () => {
        setLoans(prev => prev.filter(loan => !loan.returnDate));
        setLoanHistoryExported(false);
        showToast('Historial de devoluciones limpiado.', 'success');
    };

    const handleClearDeletionHistory = () => {
        setDeletedItems([]);
        setDeletionHistoryExported(false);
        showToast('Historial de eliminaciones limpiado.', 'success');
    };


    return (
        <div className="min-h-screen bg-gray-100 dark:bg-gray-900 text-gray-900 dark:text-gray-100">
            <Header />
            <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
                <div className="px-4 py-6 sm:px-0">
                    <div className="mb-6">
                        <div className="flex justify-between items-center mb-4">
                             <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Inventario de Herramientas</h2>
                             <button
                                onClick={handleOpenAddItemModal}
                                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                            >
                                <PlusIcon />
                                Agregar Instrumento
                            </button>
                        </div>
                        <div className="relative">
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                                placeholder="Buscar con IA (ej: 'herramientas para soldar', 'multímetro con medidor de temperatura')"
                                className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 bg-white dark:bg-gray-700"
                            />
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <SearchIcon />
                            </div>
                            <button 
                                onClick={handleSearch}
                                disabled={isSearching}
                                className="absolute inset-y-0 right-0 flex items-center px-4 bg-indigo-600 text-white rounded-r-md hover:bg-indigo-700 disabled:bg-indigo-400"
                            >
                                {isSearching ? <LoadingSpinner /> : 'Buscar'}
                            </button>
                        </div>
                    </div>
                    <InventoryTable 
                        inventory={filteredInventory} 
                        onLend={handleOpenLoanModal} 
                        onEdit={handleOpenEditModal}
                        onDelete={handleOpenDeleteModal}
                        isLoading={isSearching} 
                    />
                    <LoanHistory
                        loans={loans}
                        onReturn={handleReturnItem}
                        isExported={loanHistoryExported}
                        onExport={() => setLoanHistoryExported(true)}
                        onClearHistory={handleClearReturnedLoans}
                    />
                    <DeletionHistory
                        deletedItems={deletedItems}
                        isExported={deletionHistoryExported}
                        onExport={() => setDeletionHistoryExported(true)}
                        onClearHistory={handleClearDeletionHistory}
                    />
                </div>
            </main>
            <LoanModal
                isOpen={isLoanModalOpen}
                item={selectedItem}
                onClose={handleCloseLoanModal}
                onConfirm={handleConfirmLoan}
            />
            <AddItemModal
                isOpen={isAddItemModalOpen}
                onClose={handleCloseAddItemModal}
                onConfirm={handleConfirmAddItem}
            />
            <EditItemModal
                isOpen={isEditModalOpen}
                item={editingItem}
                onClose={handleCloseEditModal}
                onConfirm={handleConfirmEdit}
            />
            <ConfirmDeleteModal
                isOpen={isDeleteModalOpen}
                itemName={deletingItem?.name || ''}
                onClose={handleCloseDeleteModal}
                onConfirm={handleConfirmDelete}
            />
            {toast && (
                <Toast
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast(null)}
                />
            )}
        </div>
    );
};

export default App;